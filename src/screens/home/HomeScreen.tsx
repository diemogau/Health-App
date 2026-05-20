import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { MedicalEvent, Medication, FamilyProfile } from '../../types';

const { width } = Dimensions.get('window');

const EVENT_TYPE_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  illness: { icon: 'thermometer', color: '#FF6B6B', label: 'Enfermedad' },
  surgery: { icon: 'cut', color: '#FF6B6B', label: 'Cirugía' },
  vaccine: { icon: 'shield-checkmark', color: '#00D9A6', label: 'Vacuna' },
  lab_result: { icon: 'flask', color: '#3B82F6', label: 'Análisis' },
  medication: { icon: 'medical', color: '#6C63FF', label: 'Medicamento' },
  hospitalization: { icon: 'business', color: '#FF6B6B', label: 'Internación' },
  sports_injury: { icon: 'fitness', color: '#F59E0B', label: 'Lesión' },
  allergy: { icon: 'warning', color: '#F59E0B', label: 'Alergia' },
  pediatric_checkup: { icon: 'heart', color: '#00D9A6', label: 'Control' },
  other: { icon: 'document-text', color: '#64748B', label: 'Otro' },
};

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { profiles, fetchProfiles, setActiveProfile } = useProfileStore();
  const [recentEvents, setRecentEvents] = useState<MedicalEvent[]>([]);
  const [activeMedications, setActiveMedications] = useState<Medication[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<FamilyProfile | null>(null);

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user?.id]);

  useEffect(() => {
    if (profiles.length > 0 && !selectedProfile) {
      setSelectedProfile(profiles[0]);
    }
  }, [profiles]);

  useEffect(() => {
    if (selectedProfile) {
      loadProfileData(selectedProfile.id);
    }
  }, [selectedProfile]);

  const loadData = async () => {
    if (!user?.id) return;
    await fetchProfiles(user.id);
  };

  const loadProfileData = async (profileId: string) => {
    const [eventsRes, medsRes] = await Promise.all([
      supabase
        .from('medical_events')
        .select('*')
        .eq('profile_id', profileId)
        .order('date', { ascending: false })
        .limit(5),
      supabase
        .from('medications')
        .select('*')
        .eq('profile_id', profileId)
        .eq('status', 'active')
        .limit(5),
    ]);
    if (eventsRes.data) setRecentEvents(eventsRes.data);
    if (medsRes.data) setActiveMedications(medsRes.data);
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    if (selectedProfile) await loadProfileData(selectedProfile.id);
    setIsRefreshing(false);
  };

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 18) return 'Buenas tardes';
    return 'Buenas noches';
  };

  const getAge = (dob?: string) => {
    if (!dob) return null;
    const age = Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
    return `${age} años`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.userName}>{user?.full_name?.split(' ')[0] || 'Usuario'} 👋</Text>
          </View>
          <TouchableOpacity
            style={styles.headerAction}
            onPress={() => router.push('/(tabs)/ai')}
          >
            <LinearGradient colors={['#6C63FF', '#8B7FFF']} style={styles.aiButton}>
              <Ionicons name="sparkles" size={20} color="#FFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Profile Selector */}
        {profiles.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.profilesScroll}
          >
            {profiles.map((profile) => (
              <TouchableOpacity
                key={profile.id}
                style={[
                  styles.profileChip,
                  selectedProfile?.id === profile.id && styles.profileChipActive,
                ]}
                onPress={() => {
                  setSelectedProfile(profile);
                  setActiveProfile(profile);
                }}
              >
                <View style={[
                  styles.profileAvatar,
                  { backgroundColor: selectedProfile?.id === profile.id ? Colors.accent : Colors.surfaceSecondary },
                ]}>
                  <Text style={styles.profileAvatarText}>
                    {profile.full_name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text style={[
                  styles.profileChipName,
                  selectedProfile?.id === profile.id && styles.profileChipNameActive,
                ]}>
                  {profile.nickname || profile.full_name.split(' ')[0]}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.addProfileChip}
              onPress={() => router.push('/profiles/create')}
            >
              <View style={styles.addProfileIcon}>
                <Ionicons name="add" size={20} color={Colors.accent} />
              </View>
              <Text style={styles.addProfileText}>Agregar</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {profiles.length === 0 && (
          <TouchableOpacity
            style={styles.emptyProfilesCard}
            onPress={() => router.push('/profiles/create')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#6C63FF20', '#00D9A610']} style={styles.emptyProfilesGradient}>
              <Ionicons name="person-add" size={40} color={Colors.accent} />
              <Text style={styles.emptyProfilesTitle}>Creá tu primer perfil</Text>
              <Text style={styles.emptyProfilesSubtitle}>
                Agregá a tu familia para empezar a organizar su historial médico
              </Text>
              <View style={styles.emptyProfilesButton}>
                <Text style={styles.emptyProfilesButtonText}>Crear perfil familiar</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {selectedProfile && (
          <>
            {/* Profile Card */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push(`/profiles/${selectedProfile.id}`)}
            >
              <LinearGradient
                colors={['#1C1C2E', '#2D2D44']}
                style={styles.profileCard}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.profileCardHeader}>
                  <View style={styles.profileCardAvatar}>
                    <Text style={styles.profileCardAvatarText}>
                      {selectedProfile.full_name.charAt(0)}
                    </Text>
                  </View>
                  <View style={styles.profileCardInfo}>
                    <Text style={styles.profileCardName}>{selectedProfile.full_name}</Text>
                    <View style={styles.profileCardMeta}>
                      {selectedProfile.date_of_birth && (
                        <Text style={styles.profileCardMetaText}>
                          {getAge(selectedProfile.date_of_birth)}
                        </Text>
                      )}
                      {selectedProfile.blood_type && selectedProfile.blood_type !== 'Unknown' && (
                        <View style={styles.bloodTypeBadge}>
                          <Text style={styles.bloodTypeText}>🩸 {selectedProfile.blood_type}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.4)" />
                </View>

                <View style={styles.profileCardStats}>
                  {selectedProfile.allergies?.length > 0 && (
                    <View style={styles.statItem}>
                      <Ionicons name="warning" size={14} color="#F59E0B" />
                      <Text style={styles.statText}>{selectedProfile.allergies.length} alerg.</Text>
                    </View>
                  )}
                  <View style={styles.statItem}>
                    <Ionicons name="document-text" size={14} color={Colors.accent} />
                    <Text style={styles.statText}>{recentEvents.length} eventos</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Ionicons name="medical" size={14} color={Colors.teal} />
                    <Text style={styles.statText}>{activeMedications.length} medicamentos</Text>
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            {/* Quick Actions */}
            <View style={styles.quickActions}>
              {[
                { icon: 'add-circle', label: 'Nuevo evento', color: Colors.accent, route: `/timeline/create?profileId=${selectedProfile.id}` },
                { icon: 'flask', label: 'Análisis', color: '#3B82F6', route: `/analysis?profileId=${selectedProfile.id}` },
                { icon: 'qr-code', label: 'QR Emergencia', color: '#F59E0B', route: `/emergency/${selectedProfile.id}` },
                { icon: 'document-text', label: 'Pre consulta', color: '#00D9A6', route: `/preconsult/${selectedProfile.id}` },
              ].map((action) => (
                <TouchableOpacity
                  key={action.label}
                  style={styles.quickAction}
                  onPress={() => router.push(action.route as any)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.quickActionIcon, { backgroundColor: action.color + '15' }]}>
                    <Ionicons name={action.icon as any} size={24} color={action.color} />
                  </View>
                  <Text style={styles.quickActionLabel}>{action.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Active Medications */}
            {activeMedications.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Medicamentos activos</Text>
                  <TouchableOpacity onPress={() => router.push(`/medications?profileId=${selectedProfile.id}`)}>
                    <Text style={styles.sectionAction}>Ver todos</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.medsScroll}>
                  {activeMedications.map((med) => (
                    <View key={med.id} style={styles.medCard}>
                      <View style={styles.medIconContainer}>
                        <Ionicons name="medical" size={20} color={Colors.accent} />
                      </View>
                      <Text style={styles.medName} numberOfLines={1}>{med.name}</Text>
                      {med.dose && <Text style={styles.medDose}>{med.dose}</Text>}
                      {med.frequency && (
                        <Text style={styles.medFrequency} numberOfLines={1}>{med.frequency}</Text>
                      )}
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Recent Events */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Historial reciente</Text>
                <TouchableOpacity onPress={() => router.push(`/(tabs)/timeline`)}>
                  <Text style={styles.sectionAction}>Ver todo</Text>
                </TouchableOpacity>
              </View>

              {recentEvents.length === 0 ? (
                <View style={styles.emptyEvents}>
                  <Ionicons name="calendar-outline" size={40} color={Colors.textTertiary} />
                  <Text style={styles.emptyEventsTitle}>Sin eventos médicos</Text>
                  <Text style={styles.emptyEventsSubtitle}>
                    Registrá el historial médico de {selectedProfile.full_name.split(' ')[0]}
                  </Text>
                </View>
              ) : (
                recentEvents.map((event, index) => {
                  const config = EVENT_TYPE_CONFIG[event.event_type] || EVENT_TYPE_CONFIG.other;
                  return (
                    <TouchableOpacity
                      key={event.id}
                      style={[styles.eventItem, index < recentEvents.length - 1 && styles.eventItemBorder]}
                      onPress={() => router.push(`/timeline/${event.id}`)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.eventIcon, { backgroundColor: config.color + '15' }]}>
                        <Ionicons name={config.icon as any} size={18} color={config.color} />
                      </View>
                      <View style={styles.eventContent}>
                        <Text style={styles.eventTitle}>{event.title}</Text>
                        <Text style={styles.eventMeta}>
                          {config.label} · {formatDate(event.date)}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingBottom: Spacing.xxxl },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  greeting: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  userName: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.heavy,
    color: Colors.text,
  },
  headerAction: { borderRadius: Radius.full, overflow: 'hidden' },
  aiButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  profilesScroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  profileChip: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    minWidth: 72,
    ...Shadows.sm,
  },
  profileChipActive: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentMuted,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: '#FFFFFF',
  },
  profileChipName: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  profileChipNameActive: { color: Colors.accent },
  addProfileChip: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    minWidth: 72,
  },
  addProfileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addProfileText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.medium,
    color: Colors.accent,
  },

  emptyProfilesCard: {
    marginHorizontal: Spacing.lg,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  emptyProfilesGradient: {
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyProfilesTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  emptyProfilesSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyProfilesButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    marginTop: Spacing.sm,
  },
  emptyProfilesButtonText: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.sm,
  },

  profileCard: {
    marginHorizontal: Spacing.lg,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
  },
  profileCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  profileCardAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCardAvatarText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: '#FFF',
  },
  profileCardInfo: { flex: 1 },
  profileCardName: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  profileCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  profileCardMetaText: {
    fontSize: Typography.sizes.sm,
    color: 'rgba(255,255,255,0.6)',
  },
  bloodTypeBadge: {
    backgroundColor: 'rgba(255,107,107,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  bloodTypeText: {
    fontSize: Typography.sizes.xs,
    color: '#FF9999',
    fontWeight: Typography.weights.medium,
  },
  profileCardStats: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: Typography.weights.medium,
  },

  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  quickActionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  section: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  sectionAction: {
    fontSize: Typography.sizes.sm,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },

  medsScroll: { gap: Spacing.sm },
  medCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    width: 130,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  medIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  medName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  medDose: {
    fontSize: Typography.sizes.xs,
    color: Colors.accent,
    fontWeight: Typography.weights.medium,
  },
  medFrequency: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    marginTop: 2,
  },

  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
  },
  eventItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  eventIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventContent: { flex: 1 },
  eventTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  eventMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },

  emptyEvents: {
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderStyle: 'dashed',
  },
  emptyEventsTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  emptyEventsSubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
});
