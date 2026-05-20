import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
  Animated,
  PanResponder,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { Medication, MedicationStatus, FamilyProfile } from '../../types';

// ─── Constants ────────────────────────────────────────────────────────────────
type TabKey = 'activos' | 'todos' | 'completados';

const FREQUENCY_OPTIONS = [
  { value: 'once_daily', label: 'Una vez al día' },
  { value: 'twice_daily', label: 'Dos veces al día' },
  { value: 'three_times_daily', label: 'Tres veces al día' },
  { value: 'as_needed', label: 'Según necesidad' },
  { value: 'other', label: 'Otro' },
];

const STATUS_COLORS: Record<MedicationStatus, { bg: string; text: string; border: string }> = {
  active: { bg: Colors.tealLight, text: Colors.teal, border: Colors.teal + '40' },
  completed: { bg: Colors.surfaceSecondary, text: Colors.textSecondary, border: Colors.border },
  suspended: { bg: Colors.warningLight, text: Colors.warning, border: Colors.warning + '40' },
  as_needed: { bg: Colors.infoLight, text: Colors.info, border: Colors.info + '40' },
};

const STATUS_LABEL: Record<MedicationStatus, string> = {
  active: 'Activo',
  completed: 'Completado',
  suspended: 'Suspendido',
  as_needed: 'Según necesidad',
};

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: MedicationStatus }) {
  const colors = STATUS_COLORS[status] || STATUS_COLORS.completed;
  return (
    <View style={[styles.statusBadge, { backgroundColor: colors.bg, borderColor: colors.border }]}>
      <View style={[styles.statusDot, { backgroundColor: colors.text }]} />
      <Text style={[styles.statusBadgeText, { color: colors.text }]}>{STATUS_LABEL[status]}</Text>
    </View>
  );
}

// ─── Medication Card with swipe ───────────────────────────────────────────────
interface MedCardProps {
  med: Medication;
  onMarkComplete: () => void;
  onDelete: () => void;
  onPress: () => void;
}

function MedCard({ med, onMarkComplete, onDelete, onPress }: MedCardProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const [actionsVisible, setActionsVisible] = useState(false);

  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dy) < 20,
    onPanResponderMove: (_, g) => {
      if (g.dx < 0) translateX.setValue(Math.max(g.dx, -100));
    },
    onPanResponderRelease: (_, g) => {
      if (g.dx < -50) {
        Animated.spring(translateX, { toValue: -88, useNativeDriver: true }).start();
        setActionsVisible(true);
      } else {
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        setActionsVisible(false);
      }
    },
  });

  const closeActions = () => {
    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    setActionsVisible(false);
  };

  return (
    <View style={styles.swipeContainer}>
      {/* Action buttons behind card */}
      <View style={styles.swipeActions}>
        {med.status !== 'completed' && (
          <TouchableOpacity style={styles.swipeComplete} onPress={() => { closeActions(); onMarkComplete(); }}>
            <Ionicons name="checkmark-circle" size={22} color="#FFF" />
            <Text style={styles.swipeActionText}>Completar</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.swipeDelete} onPress={() => { closeActions(); onDelete(); }}>
          <Ionicons name="trash" size={22} color="#FFF" />
          <Text style={styles.swipeActionText}>Borrar</Text>
        </TouchableOpacity>
      </View>

      {/* Card */}
      <Animated.View style={[styles.medCard, { transform: [{ translateX }] }]} {...panResponder.panHandlers}>
        <TouchableOpacity onPress={onPress} onLongPress={() => {
          Alert.alert(med.name, 'Elegí una acción', [
            med.status !== 'completed' && { text: 'Marcar completado', onPress: onMarkComplete } as any,
            { text: 'Eliminar', style: 'destructive', onPress: onDelete },
            { text: 'Cancelar', style: 'cancel' },
          ].filter(Boolean) as any[]);
        }} activeOpacity={0.85}>
          <View style={styles.medCardInner}>
            <View style={[styles.medIcon, { backgroundColor: STATUS_COLORS[med.status]?.bg || Colors.accentMuted }]}>
              <Ionicons name="medical" size={20} color={STATUS_COLORS[med.status]?.text || Colors.accent} />
            </View>
            <View style={styles.medInfo}>
              <View style={styles.medNameRow}>
                <Text style={styles.medName} numberOfLines={1}>{med.name}</Text>
                <StatusBadge status={med.status} />
              </View>
              {med.generic_name && (
                <Text style={styles.medGeneric} numberOfLines={1}>{med.generic_name}</Text>
              )}
              <View style={styles.medDetails}>
                {med.dose && (
                  <View style={styles.medDetailChip}>
                    <Ionicons name="fitness" size={11} color={Colors.textSecondary} />
                    <Text style={styles.medDetailText}>{med.dose}</Text>
                  </View>
                )}
                {med.frequency && (
                  <View style={styles.medDetailChip}>
                    <Ionicons name="time" size={11} color={Colors.textSecondary} />
                    <Text style={styles.medDetailText}>{med.frequency}</Text>
                  </View>
                )}
                {med.prescribed_by && (
                  <View style={styles.medDetailChip}>
                    <Ionicons name="person" size={11} color={Colors.textSecondary} />
                    <Text style={styles.medDetailText} numberOfLines={1}>{med.prescribed_by}</Text>
                  </View>
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// ─── Add Medication Form ──────────────────────────────────────────────────────
interface AddMedFormProps {
  visible: boolean;
  profileId: string;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}

const INITIAL_FORM = {
  name: '',
  generic_name: '',
  dose: '',
  frequency: '',
  start_date: '',
  end_date: '',
  prescribed_by: '',
  reason: '',
  side_effects_input: '',
  side_effects: [] as string[],
  notes: '',
  status: 'active' as MedicationStatus,
};

function AddMedModal({ visible, profileId, userId, onClose, onSaved }: AddMedFormProps) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => { if (visible) setForm(INITIAL_FORM); }, [visible]);

  const set = (key: keyof typeof INITIAL_FORM, value: any) => setForm((f) => ({ ...f, [key]: value }));

  const addSideEffect = () => {
    const val = form.side_effects_input.trim();
    if (!val) return;
    set('side_effects', [...form.side_effects, val]);
    set('side_effects_input', '');
  };

  const removeSideEffect = (i: number) => {
    set('side_effects', form.side_effects.filter((_, idx) => idx !== i));
  };

  const save = async () => {
    if (!form.name.trim()) {
      Alert.alert('Campo requerido', 'El nombre del medicamento es obligatorio.');
      return;
    }
    setIsSaving(true);
    try {
      const { error } = await supabase.from('medications').insert({
        profile_id: profileId,
        user_id: userId,
        name: form.name.trim(),
        generic_name: form.generic_name.trim() || null,
        dose: form.dose.trim() || null,
        frequency: form.frequency || null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        prescribed_by: form.prescribed_by.trim() || null,
        reason: form.reason.trim() || null,
        side_effects: form.side_effects,
        notes: form.notes.trim() || null,
        status: form.status,
      });
      if (error) throw error;
      onSaved();
      onClose();
    } catch {
      Alert.alert('Error', 'No se pudo guardar el medicamento.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.formContainer} edges={['top']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {/* Form header */}
          <View style={styles.formHeader}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.formCancel}>Cancelar</Text>
            </TouchableOpacity>
            <Text style={styles.formTitle}>Nuevo medicamento</Text>
            <TouchableOpacity onPress={save} disabled={isSaving}>
              {isSaving ? (
                <ActivityIndicator size="small" color={Colors.accent} />
              ) : (
                <Text style={styles.formSave}>Guardar</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
            {/* Name */}
            <Text style={styles.fieldLabel}>Nombre <Text style={{ color: Colors.error }}>*</Text></Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="ej. Ibuprofeno"
              placeholderTextColor={Colors.textTertiary}
              value={form.name}
              onChangeText={(v) => set('name', v)}
            />

            {/* Generic name */}
            <Text style={styles.fieldLabel}>Nombre genérico</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="ej. Ibuprofen"
              placeholderTextColor={Colors.textTertiary}
              value={form.generic_name}
              onChangeText={(v) => set('generic_name', v)}
            />

            {/* Dose */}
            <Text style={styles.fieldLabel}>Dosis</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="ej. 400mg"
              placeholderTextColor={Colors.textTertiary}
              value={form.dose}
              onChangeText={(v) => set('dose', v)}
            />

            {/* Frequency */}
            <Text style={styles.fieldLabel}>Frecuencia</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.freqScroll}>
              <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                {FREQUENCY_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.freqChip, form.frequency === opt.label && styles.freqChipActive]}
                    onPress={() => set('frequency', opt.label)}
                  >
                    <Text style={[styles.freqChipText, form.frequency === opt.label && styles.freqChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {/* Dates row */}
            <View style={styles.dateRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Fecha inicio</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="AAAA-MM-DD"
                  placeholderTextColor={Colors.textTertiary}
                  value={form.start_date}
                  onChangeText={(v) => set('start_date', v)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Fecha fin</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="AAAA-MM-DD"
                  placeholderTextColor={Colors.textTertiary}
                  value={form.end_date}
                  onChangeText={(v) => set('end_date', v)}
                />
              </View>
            </View>

            {/* Prescribed by */}
            <Text style={styles.fieldLabel}>Médico prescriptor</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="ej. Dr. García"
              placeholderTextColor={Colors.textTertiary}
              value={form.prescribed_by}
              onChangeText={(v) => set('prescribed_by', v)}
            />

            {/* Reason */}
            <Text style={styles.fieldLabel}>Motivo</Text>
            <TextInput
              style={styles.fieldInput}
              placeholder="¿Para qué se toma?"
              placeholderTextColor={Colors.textTertiary}
              value={form.reason}
              onChangeText={(v) => set('reason', v)}
            />

            {/* Side effects chips */}
            <Text style={styles.fieldLabel}>Efectos secundarios</Text>
            <View style={styles.chipsRow}>
              {form.side_effects.map((se, i) => (
                <TouchableOpacity key={i} style={styles.sideEffectChip} onPress={() => removeSideEffect(i)}>
                  <Text style={styles.sideEffectChipText}>{se}</Text>
                  <Ionicons name="close" size={12} color={Colors.warning} />
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.addChipRow}>
              <TextInput
                style={[styles.fieldInput, { flex: 1, marginBottom: 0 }]}
                placeholder="Agregar efecto secundario"
                placeholderTextColor={Colors.textTertiary}
                value={form.side_effects_input}
                onChangeText={(v) => set('side_effects_input', v)}
                onSubmitEditing={addSideEffect}
                returnKeyType="done"
              />
              <TouchableOpacity style={styles.addChipButton} onPress={addSideEffect}>
                <Ionicons name="add" size={20} color={Colors.accent} />
              </TouchableOpacity>
            </View>

            {/* Status */}
            <Text style={styles.fieldLabel}>Estado</Text>
            <View style={styles.statusRow}>
              {(['active', 'as_needed', 'completed', 'suspended'] as MedicationStatus[]).map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.statusOption, form.status === s && styles.statusOptionActive]}
                  onPress={() => set('status', s)}
                >
                  <Text style={[styles.statusOptionText, form.status === s && styles.statusOptionTextActive]}>
                    {STATUS_LABEL[s]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Notes */}
            <Text style={styles.fieldLabel}>Notas</Text>
            <TextInput
              style={[styles.fieldInput, styles.fieldTextarea]}
              placeholder="Observaciones adicionales..."
              placeholderTextColor={Colors.textTertiary}
              value={form.notes}
              onChangeText={(v) => set('notes', v)}
              multiline
              numberOfLines={3}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function MedicationsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const [activeTab, setActiveTab] = useState<TabKey>('activos');
  const [selectedProfile, setSelectedProfile] = useState<FamilyProfile | null>(null);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    if (user?.id) fetchProfiles(user.id);
  }, [user?.id]);

  useEffect(() => {
    if (profiles.length > 0 && !selectedProfile) setSelectedProfile(profiles[0]);
  }, [profiles]);

  useEffect(() => {
    if (selectedProfile) loadMedications();
  }, [selectedProfile]);

  const loadMedications = async () => {
    if (!selectedProfile) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('medications')
        .select('*')
        .eq('profile_id', selectedProfile.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMedications(data || []);
    } catch {
      Alert.alert('Error', 'No se pudieron cargar los medicamentos.');
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadMedications();
    setIsRefreshing(false);
  };

  const filteredMeds = medications.filter((m) => {
    if (activeTab === 'activos') return m.status === 'active' || m.status === 'as_needed';
    if (activeTab === 'completados') return m.status === 'completed' || m.status === 'suspended';
    return true;
  });

  const markComplete = async (id: string) => {
    try {
      await supabase.from('medications').update({ status: 'completed', updated_at: new Date().toISOString() }).eq('id', id);
      setMedications((prev) => prev.map((m) => (m.id === id ? { ...m, status: 'completed' } : m)));
    } catch {
      Alert.alert('Error', 'No se pudo actualizar el estado.');
    }
  };

  const deleteMed = (id: string, name: string) => {
    Alert.alert('Eliminar medicamento', `¿Estás seguro que querés eliminar "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive', onPress: async () => {
          try {
            await supabase.from('medications').delete().eq('id', id);
            setMedications((prev) => prev.filter((m) => m.id !== id));
          } catch {
            Alert.alert('Error', 'No se pudo eliminar el medicamento.');
          }
        }
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Medicamentos</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setShowAddModal(true)}
          activeOpacity={0.85}
        >
          <LinearGradient colors={[Colors.accent, Colors.accentLight]} style={styles.addBtnGradient}>
            <Ionicons name="add" size={22} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Profile selector */}
      {profiles.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.profilesScroll}
        >
          {profiles.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.profileChip, selectedProfile?.id === p.id && styles.profileChipActive]}
              onPress={() => setSelectedProfile(p)}
            >
              <View style={[styles.profileAvatar, { backgroundColor: selectedProfile?.id === p.id ? Colors.accent : Colors.surfaceSecondary }]}>
                <Text style={[styles.profileAvatarText, { color: selectedProfile?.id === p.id ? '#FFF' : Colors.textSecondary }]}>
                  {p.full_name.charAt(0)}
                </Text>
              </View>
              <Text style={[styles.profileChipName, selectedProfile?.id === p.id && { color: Colors.accent }]}>
                {p.nickname || p.full_name.split(' ')[0]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Summary bar */}
      {selectedProfile && (
        <View style={styles.summaryBar}>
          {[
            { label: 'Activos', count: medications.filter((m) => m.status === 'active').length, color: Colors.teal },
            { label: 'S. necesidad', count: medications.filter((m) => m.status === 'as_needed').length, color: Colors.info },
            { label: 'Completados', count: medications.filter((m) => m.status === 'completed').length, color: Colors.textSecondary },
            { label: 'Suspendidos', count: medications.filter((m) => m.status === 'suspended').length, color: Colors.warning },
          ].map((stat) => (
            <View key={stat.label} style={styles.statItem}>
              <Text style={[styles.statCount, { color: stat.color }]}>{stat.count}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {(['activos', 'todos', 'completados'] as TabKey[]).map((tab) => {
          const labels = { activos: 'Activos', todos: 'Todos', completados: 'Completados' };
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {labels[tab]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* List */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.accent} />
        </View>
      ) : (
        <FlatList
          data={filteredMeds}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <MedCard
              med={item}
              onMarkComplete={() => markComplete(item.id)}
              onDelete={() => deleteMed(item.id, item.name)}
              onPress={() => router.push(`/medications/${item.id}` as any)}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="medical-outline" size={48} color={Colors.textTertiary} />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab === 'activos' ? 'Sin medicamentos activos' : 'Sin medicamentos'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeTab === 'activos'
                  ? 'Presioná + para agregar un medicamento activo'
                  : 'El historial de medicamentos aparecerá aquí'}
              </Text>
              {activeTab === 'activos' && (
                <TouchableOpacity style={styles.emptyButton} onPress={() => setShowAddModal(true)}>
                  <Text style={styles.emptyButtonText}>Agregar medicamento</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* Add medication modal */}
      {selectedProfile && user && (
        <AddMedModal
          visible={showAddModal}
          profileId={selectedProfile.id}
          userId={user.id}
          onClose={() => setShowAddModal(false)}
          onSaved={loadMedications}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },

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
  headerTitle: {
    flex: 1,
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginLeft: Spacing.sm,
  },
  addBtn: { borderRadius: 22, overflow: 'hidden' },
  addBtnGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Profile selector
  profilesScroll: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  profileChipActive: { borderColor: Colors.accent, backgroundColor: Colors.accentMuted },
  profileAvatar: {
    width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
  },
  profileAvatarText: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  profileChipName: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.medium, color: Colors.textSecondary },

  // Summary bar
  summaryBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: Spacing.lg,
  },
  statItem: { alignItems: 'center', flex: 1 },
  statCount: { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold },
  statLabel: { fontSize: 10, color: Colors.textSecondary, fontWeight: Typography.weights.medium, textAlign: 'center' },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: Colors.accent },
  tabText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  tabTextActive: { color: Colors.accent, fontWeight: Typography.weights.semibold },

  // List
  listContent: { padding: Spacing.md, gap: Spacing.sm, paddingBottom: Spacing.xxxl },

  // Swipe
  swipeContainer: { position: 'relative', overflow: 'hidden', borderRadius: Radius.lg },
  swipeActions: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  swipeComplete: {
    backgroundColor: Colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    gap: 4,
  },
  swipeDelete: {
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    gap: 4,
  },
  swipeActionText: { color: '#FFF', fontSize: 10, fontWeight: Typography.weights.semibold },

  // Med card
  medCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.sm,
  },
  medCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  medIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medInfo: { flex: 1, gap: 4 },
  medNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  medName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    flex: 1,
  },
  medGeneric: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },
  medDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  medDetailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  medDetailText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },

  // Status badge
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 10, fontWeight: Typography.weights.semibold },

  // Empty state
  emptyState: {
    alignItems: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
    marginTop: Spacing.xl,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  emptySubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    marginTop: Spacing.sm,
  },
  emptyButtonText: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.sm,
  },

  // Form modal
  formContainer: { flex: 1, backgroundColor: Colors.background },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  formCancel: {
    fontSize: Typography.sizes.md,
    color: Colors.textSecondary,
  },
  formTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  formSave: {
    fontSize: Typography.sizes.md,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
  formContent: {
    padding: Spacing.lg,
    gap: Spacing.xs,
    paddingBottom: Spacing.xxxl,
  },
  fieldLabel: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  fieldInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: Typography.sizes.md,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  fieldTextarea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  freqScroll: { marginVertical: Spacing.sm },
  freqChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  freqChipActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentMuted,
  },
  freqChipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  freqChipTextActive: { color: Colors.accent },
  dateRow: { flexDirection: 'row', gap: Spacing.md },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: Spacing.xs,
  },
  sideEffectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    backgroundColor: Colors.warningLight,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.warning + '30',
  },
  sideEffectChipText: {
    fontSize: Typography.sizes.xs,
    color: Colors.warning,
    fontWeight: Typography.weights.medium,
  },
  addChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  addChipButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginVertical: Spacing.sm,
  },
  statusOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  statusOptionActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentMuted,
  },
  statusOptionText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  statusOptionTextActive: { color: Colors.accent },
});
