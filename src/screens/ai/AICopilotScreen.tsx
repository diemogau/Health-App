import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { sendMessageToClaude, buildProfileContext } from '../../services/claude';
import { AIMessage, FamilyProfile, Medication, MedicalEvent, LabResult } from '../../types';

const QUICK_PROMPTS = [
  { id: '1', label: 'Resumí el historial', icon: 'document-text' },
  { id: '2', label: 'Explicame estos análisis', icon: 'flask' },
  { id: '3', label: '¿Qué medicamentos toma?', icon: 'medical' },
  { id: '4', label: 'Preparar pre-consulta', icon: 'calendar' },
];

// ─── Typing Indicator ────────────────────────────────────────────────────────
function TypingIndicator() {
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0.3, duration: 400, useNativeDriver: true }),
          Animated.delay(800 - delay),
        ])
      );

    const a1 = pulse(dot1, 0);
    const a2 = pulse(dot2, 200);
    const a3 = pulse(dot3, 400);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.typingBubble}>
      {[dot1, dot2, dot3].map((dot, i) => (
        <Animated.View key={i} style={[styles.typingDot, { opacity: dot }]} />
      ))}
    </View>
  );
}

// ─── Profile Selector Modal ───────────────────────────────────────────────────
interface ProfileSelectorProps {
  visible: boolean;
  profiles: FamilyProfile[];
  selected: FamilyProfile | null;
  onSelect: (profile: FamilyProfile) => void;
  onClose: () => void;
}

function ProfileSelectorModal({ visible, profiles, selected, onSelect, onClose }: ProfileSelectorProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.profileModal}>
          <Text style={styles.profileModalTitle}>Seleccionar perfil</Text>
          {profiles.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.profileModalItem, selected?.id === p.id && styles.profileModalItemActive]}
              onPress={() => { onSelect(p); onClose(); }}
            >
              <View style={[styles.profileModalAvatar, { backgroundColor: selected?.id === p.id ? Colors.accent : Colors.accentMuted }]}>
                <Text style={[styles.profileModalAvatarText, { color: selected?.id === p.id ? '#FFF' : Colors.accent }]}>
                  {p.full_name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileModalName}>{p.full_name}</Text>
                {p.date_of_birth && (
                  <Text style={styles.profileModalSub}>
                    {Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} años
                  </Text>
                )}
              </View>
              {selected?.id === p.id && <Ionicons name="checkmark-circle" size={20} color={Colors.accent} />}
            </TouchableOpacity>
          ))}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function AICopilotScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<FamilyProfile | null>(null);
  const [showProfileSelector, setShowProfileSelector] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [contextData, setContextData] = useState<{ medications: Medication[]; events: MedicalEvent[]; labResults: LabResult[] } | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);

  // ── Boot ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (user?.id) {
      fetchProfiles(user.id);
    }
  }, [user?.id]);

  useEffect(() => {
    if (profiles.length > 0 && !selectedProfile) {
      setSelectedProfile(profiles[0]);
    }
  }, [profiles]);

  useEffect(() => {
    if (selectedProfile) {
      loadOrCreateSession();
      loadProfileContext();
    }
  }, [selectedProfile]);

  // ── Session management ────────────────────────────────────────────────────
  const loadOrCreateSession = async () => {
    if (!user?.id || !selectedProfile) return;

    try {
      const { data: existing } = await supabase
        .from('chat_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('profile_id', selectedProfile.id)
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

      if (existing) {
        setSessionId(existing.id);
        setMessages(existing.messages || []);
      } else {
        const { data: created } = await supabase
          .from('chat_sessions')
          .insert({ user_id: user.id, profile_id: selectedProfile.id, messages: [] })
          .select()
          .single();
        if (created) {
          setSessionId(created.id);
          setMessages([]);
        }
      }
    } catch {
      // If table doesn't exist yet, start with empty local state
      setMessages([]);
    }
  };

  const persistMessages = useCallback(async (msgs: AIMessage[]) => {
    if (!sessionId) return;
    try {
      await supabase
        .from('chat_sessions')
        .update({ messages: msgs, updated_at: new Date().toISOString() })
        .eq('id', sessionId);
    } catch { /* silent */ }
  }, [sessionId]);

  // ── Context loading ───────────────────────────────────────────────────────
  const loadProfileContext = async () => {
    if (!selectedProfile) return;
    try {
      const [medsRes, eventsRes, labsRes] = await Promise.all([
        supabase.from('medications').select('*').eq('profile_id', selectedProfile.id),
        supabase.from('medical_events').select('*').eq('profile_id', selectedProfile.id).order('date', { ascending: false }).limit(10),
        supabase.from('lab_results').select('*').eq('profile_id', selectedProfile.id).order('date', { ascending: false }).limit(5),
      ]);
      setContextData({
        medications: medsRes.data || [],
        events: eventsRes.data || [],
        labResults: labsRes.data || [],
      });
    } catch { /* silent */ }
  };

  // ── Send message ──────────────────────────────────────────────────────────
  const sendMessage = async (text?: string) => {
    const content = (text || inputText).trim();
    if (!content || isTyping) return;

    const userMsg: AIMessage = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      profile_id: selectedProfile?.id,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputText('');
    setIsTyping(true);
    scrollRef.current?.scrollToEnd({ animated: true });

    try {
      const systemContext =
        selectedProfile && contextData
          ? buildProfileContext(selectedProfile, contextData.events, contextData.medications, contextData.labResults)
          : undefined;

      const claudeMessages = nextMessages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
      const reply = await sendMessageToClaude(claudeMessages, systemContext);

      const assistantMsg: AIMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
        profile_id: selectedProfile?.id,
      };

      const finalMessages = [...nextMessages, assistantMsg];
      setMessages(finalMessages);
      await persistMessages(finalMessages);
      scrollRef.current?.scrollToEnd({ animated: true });
    } catch (err) {
      Alert.alert('Error', 'No se pudo contactar al asistente. Revisá tu conexión.');
    } finally {
      setIsTyping(false);
    }
  };

  const clearChat = () => {
    Alert.alert('Borrar conversación', '¿Seguro que querés borrar esta conversación?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar', style: 'destructive', onPress: async () => {
          setMessages([]);
          await persistMessages([]);
        }
      },
    ]);
  };

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

  const isEmpty = messages.length === 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <LinearGradient colors={['#6C63FF', '#8B7FFF']} style={styles.headerLogo}>
            <Ionicons name="sparkles" size={16} color="#FFF" />
          </LinearGradient>
          <View>
            <Text style={styles.headerTitle}>Health OS AI</Text>
            <Text style={styles.headerSub}>Copilot de salud</Text>
          </View>
        </View>
        <TouchableOpacity onPress={clearChat} style={styles.headerAction}>
          <Ionicons name="trash-outline" size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* ── Profile Context Banner ─────────────────────────────────────── */}
      <TouchableOpacity
        style={styles.profileBanner}
        onPress={() => setShowProfileSelector(true)}
        activeOpacity={0.8}
      >
        <View style={styles.profileBannerAvatar}>
          <Text style={styles.profileBannerAvatarText}>
            {selectedProfile ? selectedProfile.full_name.charAt(0).toUpperCase() : '?'}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.profileBannerLabel}>Consultando sobre</Text>
          <Text style={styles.profileBannerName} numberOfLines={1}>
            {selectedProfile?.full_name || 'Seleccionar perfil'}
          </Text>
        </View>
        <Ionicons name="chevron-down" size={16} color={Colors.textSecondary} />
      </TouchableOpacity>

      {/* ── Disclaimer ─────────────────────────────────────────────────── */}
      <View style={styles.disclaimer}>
        <Ionicons name="information-circle" size={14} color={Colors.warning} />
        <Text style={styles.disclaimerText}>
          Health OS AI no reemplaza la opinión médica profesional
        </Text>
      </View>

      {/* ── Messages ───────────────────────────────────────────────────── */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.messagesList}
          contentContainerStyle={[styles.messagesContent, isEmpty && styles.messagesContentEmpty]}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          keyboardShouldPersistTaps="handled"
        >
          {/* Quick prompts when empty */}
          {isEmpty && (
            <View style={styles.emptyState}>
              <LinearGradient colors={['#6C63FF20', '#00D9A610']} style={styles.emptyIllustration}>
                <Ionicons name="sparkles" size={48} color={Colors.accent} />
              </LinearGradient>
              <Text style={styles.emptyTitle}>¿En qué puedo ayudarte?</Text>
              <Text style={styles.emptySubtitle}>
                Preguntame sobre el historial médico, medicamentos o análisis de{' '}
                {selectedProfile?.full_name?.split(' ')[0] || 'tu familiar'}.
              </Text>
              <View style={styles.promptsGrid}>
                {QUICK_PROMPTS.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.promptChip}
                    onPress={() => sendMessage(p.label)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name={p.icon as any} size={16} color={Colors.accent} />
                    <Text style={styles.promptChipText}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Message bubbles */}
          {messages.map((msg) => (
            <View
              key={msg.id}
              style={[styles.messageRow, msg.role === 'user' ? styles.messageRowUser : styles.messageRowAssistant]}
            >
              {msg.role === 'assistant' && (
                <LinearGradient colors={['#6C63FF', '#8B7FFF']} style={styles.assistantAvatar}>
                  <Ionicons name="sparkles" size={12} color="#FFF" />
                </LinearGradient>
              )}
              <View
                style={[
                  styles.bubble,
                  msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant,
                ]}
              >
                <Text style={[styles.bubbleText, msg.role === 'user' && styles.bubbleTextUser]}>
                  {msg.content}
                </Text>
                <Text style={[styles.bubbleTime, msg.role === 'user' && styles.bubbleTimeUser]}>
                  {formatTime(msg.timestamp)}
                </Text>
              </View>
            </View>
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <View style={styles.messageRowAssistant}>
              <LinearGradient colors={['#6C63FF', '#8B7FFF']} style={styles.assistantAvatar}>
                <Ionicons name="sparkles" size={12} color="#FFF" />
              </LinearGradient>
              <TypingIndicator />
            </View>
          )}
        </ScrollView>

        {/* ── Quick prompts strip when chat has messages ────────────────── */}
        {!isEmpty && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.promptsStrip}
            contentContainerStyle={styles.promptsStripContent}
            keyboardShouldPersistTaps="always"
          >
            {QUICK_PROMPTS.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.promptStripChip}
                onPress={() => sendMessage(p.label)}
              >
                <Text style={styles.promptStripChipText}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* ── Input bar ────────────────────────────────────────────────── */}
        <View style={styles.inputBar}>
          <View style={styles.inputContainer}>
            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder="Preguntá sobre salud, medicamentos..."
              placeholderTextColor={Colors.textTertiary}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={1000}
              returnKeyType="default"
            />
            <TouchableOpacity style={styles.voiceButton}>
              <Ionicons name="mic-outline" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.sendButton, (!inputText.trim() || isTyping) && styles.sendButtonDisabled]}
            onPress={() => sendMessage()}
            disabled={!inputText.trim() || isTyping}
          >
            <LinearGradient
              colors={inputText.trim() && !isTyping ? ['#6C63FF', '#8B7FFF'] : [Colors.border, Colors.border]}
              style={styles.sendButtonGradient}
            >
              {isTyping ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Ionicons name="send" size={18} color="#FFF" />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* ── Profile selector modal ────────────────────────────────────── */}
      <ProfileSelectorModal
        visible={showProfileSelector}
        profiles={profiles}
        selected={selectedProfile}
        onSelect={(p) => { setSelectedProfile(p); setMessages([]); }}
        onClose={() => setShowProfileSelector(false)}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  headerBack: { padding: Spacing.xs },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  headerLogo: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  headerSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  headerAction: { padding: Spacing.xs },

  // Profile banner
  profileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.accentMuted,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E6FF',
  },
  profileBannerAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBannerAvatarText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: '#FFF',
  },
  profileBannerLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
  },
  profileBannerName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.warningLight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FEF3C7',
  },
  disclaimerText: {
    fontSize: Typography.sizes.xs,
    color: Colors.warning,
    fontWeight: Typography.weights.medium,
    flex: 1,
  },

  // Messages list
  messagesList: { flex: 1 },
  messagesContent: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  messagesContentEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  // Empty state
  emptyState: { alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.md },
  emptyIllustration: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  promptsGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.accent + '40',
    ...Shadows.sm,
  },
  promptChipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
  },

  // Message rows
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.xs,
    marginBottom: 4,
  },
  messageRowUser: { justifyContent: 'flex-end' },
  messageRowAssistant: { justifyContent: 'flex-start' },

  assistantAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  bubble: {
    maxWidth: '80%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    gap: 4,
  },
  bubbleUser: {
    backgroundColor: Colors.accent,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: Colors.surface,
    borderBottomLeftRadius: 4,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  bubbleText: {
    fontSize: Typography.sizes.md,
    color: Colors.text,
    lineHeight: 22,
  },
  bubbleTextUser: { color: '#FFF' },
  bubbleTime: {
    fontSize: 10,
    color: Colors.textTertiary,
    alignSelf: 'flex-end',
  },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.6)' },

  // Typing indicator bubble
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.lg,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.sm,
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.textTertiary,
  },

  // Quick prompts strip (shown when messages exist)
  promptsStrip: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    maxHeight: 48,
  },
  promptsStripContent: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  promptStripChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    backgroundColor: Colors.accentMuted,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.accent + '30',
  },
  promptStripChipText: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: Typography.sizes.md,
    color: Colors.text,
    maxHeight: 120,
    paddingVertical: Spacing.xs,
  },
  voiceButton: { padding: Spacing.xs, marginBottom: 2 },
  sendButton: { borderRadius: 22 },
  sendButtonDisabled: { opacity: 0.5 },
  sendButtonGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Profile selector modal
  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
  },
  profileModal: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.sm,
  },
  profileModalTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  profileModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  profileModalItemActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentMuted,
  },
  profileModalAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileModalAvatarText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
  },
  profileModalName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  profileModalSub: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
