import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { MedicalEvent, Medication } from '../../types';

const EVENT_COLORS: Record<string, string> = {
  illness: '#FF6B6B',
  surgery: '#E91E63',
  vaccine: '#00D9A6',
  lab_result: '#3B82F6',
  medication: '#6C63FF',
  other: '#64748B',
};

export default function ProfileDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profiles } = useProfileStore();
  const [recentEvents, setRecentEvents] = useState<MedicalEvent[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const profile = profiles.find((p) => p.id === id);

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  const loadData = async () => {
    const [eventsRes, medsRes] = await Promise.all([
      supabase.from('medical_events').select('*').eq('profile_id', id).order('date', { ascending: false }).limit(10),
      supabase.from('medications').select('*').eq('profile_id', id).order('created_at', { ascending: false }),
    ]);
    if (eventsRes.data) setRecentEvents(eventsRes.data);
    if (medsRes.data) setMedications(medsRes.data);
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const getAge = () => {
    if (!profile?.date_of_birth) return null;
    return Math.floor((Date.now() - new Date(profile.date_of_birth).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  };

  if (!profile) {
    return (
      <View style={styles.notFound}>
        <Text>Perfil no encontrado</Text>
      </View>
    );
  }

  const age = getAge();
  const activeMeds = medications.filter((m) => m.status === 'active');

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <LinearGradient colors={['#1C1C2E', '#2D2D44']} style={styles.heroSection}>
          <View style={styles.heroContent}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{profile.full_name.charAt(0)}</Text>
            </View>
            <Text style={styles.profileName}>{profile.full_name}</Text>
            {age !== null && (
              <Text style={styles.profileAge}>{age} años</Text>
            )}

            <View style={styles.heroBadges}>
              {profile.blood_type && profile.blood_type !== 'Unknown' && (
                <View style={styles.bloodBadge}>
                  <Text style={styles.bloodBadgeText}>🩸 {profile.blood_type}</Text>
                </View>
              )}
              {profile.sex && (
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>
                    {profile.sex === 'male' ? '♂ Masculino' : profile.sex === 'female' ? '♀ Femenino' : 'Otro'}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.heroActions}>
              <TouchableOpacity
                style={styles.heroAction}
                onPress={() => router.push(`/timeline/create?profileId=${profile.id}`)}
              >
                <Ionicons name="add-circle" size={20} color="#FFF" />
                <Text style={styles.heroActionText}>Evento</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroAction}
                onPress={() => router.push(`/emergency/${profile.id}`)}
              >
                <Ionicons name="qr-code" size={20} color="#FFF" />
                <Text style={styles.heroActionText}>QR Emergencia</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroAction}
                onPress={() => router.push(`/(tabs)/ai`)}
              >
                <Ionicons name="sparkles" size={20} color="#FFF" />
                <Text style={styles.heroActionText}>AI Copilot</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroAction}
                onPress={() => router.push(`/profiles/create?id=${profile.id}`)}
              >
                <Ionicons name="pencil" size={20} color="#FFF" />
                <Text style={styles.heroActionText}>Editar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>

        {/* Medical Card */}
        <View style={styles.medCard}>
          <Text style={styles.medCardTitle}>Carnet médico</Text>
          <View style={styles.medCardGrid}>
            <InfoCell
              icon="water"
              iconColor="#FF6B6B"
              label="Sangre"
              value={profile.blood_type !== 'Unknown' ? profile.blood_type : '—'}
            />
            <InfoCell
              icon="warning"
              iconColor="#F59E0B"
              label="Alergias"
              value={profile.allergies?.length > 0 ? `${profile.allergies.length} registradas` : 'Ninguna'}
            />
            <InfoCell
              icon="barbell"
              iconColor="#3B82F6"
              label="Actividad"
              value={profile.activity_level?.replace('_', ' ') || '—'}
            />
            <InfoCell
              icon="scale"
              iconColor="#00D9A6"
              label="Peso"
              value={profile.weight_kg ? `${profile.weight_kg} kg` : '—'}
            />
            <InfoCell
              icon="resize"
              iconColor="#6C63FF"
              label="Altura"
              value={profile.height_cm ? `${profile.height_cm} cm` : '—'}
            />
            <InfoCell
              icon="flame"
              iconColor="#EF4444"
              label="Fumador"
              value={profile.is_smoker ? 'Sí' : 'No'}
            />
          </View>
        </View>

        {/* Allergies */}
        {profile.allergies?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Alergias conocidas</Text>
            <View style={styles.chipContainer}>
              {profile.allergies.map((allergy, i) => (
                <View key={i} style={styles.allergyChip}>
                  <Ionicons name="warning" size={12} color={Colors.warning} />
                  <Text style={styles.allergyChipText}>{allergy}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Chronic Conditions */}
        {profile.chronic_conditions?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Condiciones crónicas</Text>
            <View style={styles.chipContainer}>
              {profile.chronic_conditions.map((condition, i) => (
                <View key={i} style={styles.conditionChip}>
                  <Text style={styles.conditionChipText}>{condition}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Active Medications */}
        {activeMeds.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Medicamentos activos</Text>
              <TouchableOpacity onPress={() => router.push(`/medications?profileId=${profile.id}`)}>
                <Text style={styles.sectionLink}>Ver todos</Text>
              </TouchableOpacity>
            </View>
            {activeMeds.slice(0, 4).map((med) => (
              <View key={med.id} style={styles.medItem}>
                <View style={styles.medItemIcon}>
                  <Ionicons name="medical" size={16} color={Colors.teal} />
                </View>
                <View style={styles.medItemContent}>
                  <Text style={styles.medItemName}>{med.name}</Text>
                  <Text style={styles.medItemDetail}>{med.dose} · {med.frequency}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Emergency Contact */}
        {profile.emergency_contact_name && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Contacto de emergencia</Text>
            <View style={styles.emergencyCard}>
              <View style={styles.emergencyIcon}>
                <Ionicons name="call" size={24} color={Colors.error} />
              </View>
              <View style={styles.emergencyInfo}>
                <Text style={styles.emergencyName}>{profile.emergency_contact_name}</Text>
                {profile.emergency_contact_phone && (
                  <Text style={styles.emergencyPhone}>{profile.emergency_contact_phone}</Text>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Recent Events */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Historial médico</Text>
            <TouchableOpacity onPress={() => router.push(`/(tabs)/timeline`)}>
              <Text style={styles.sectionLink}>Ver todo</Text>
            </TouchableOpacity>
          </View>

          {recentEvents.length === 0 ? (
            <TouchableOpacity
              style={styles.emptyEvents}
              onPress={() => router.push(`/timeline/create?profileId=${profile.id}`)}
            >
              <Ionicons name="add-circle-outline" size={32} color={Colors.accent} />
              <Text style={styles.emptyEventsText}>Agregar primer evento médico</Text>
            </TouchableOpacity>
          ) : (
            recentEvents.slice(0, 5).map((event) => (
              <TouchableOpacity
                key={event.id}
                style={styles.eventItem}
                onPress={() => router.push(`/timeline/${event.id}`)}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.eventDot,
                  { backgroundColor: EVENT_COLORS[event.event_type] || Colors.textTertiary },
                ]} />
                <View style={styles.eventContent}>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  <Text style={styles.eventDate}>
                    {new Date(event.date).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoCell({ icon, iconColor, label, value }: {
  icon: string; iconColor: string; label: string; value: string;
}) {
  return (
    <View style={infoCellStyles.cell}>
      <Ionicons name={icon as any} size={18} color={iconColor} />
      <Text style={infoCellStyles.label}>{label}</Text>
      <Text style={infoCellStyles.value}>{value}</Text>
    </View>
  );
}

const infoCellStyles = StyleSheet.create({
  cell: {
    width: '30%',
    alignItems: 'center',
    padding: Spacing.sm,
    gap: 4,
  },
  label: {
    fontSize: 10,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
  },
  value: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    textAlign: 'center',
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingBottom: Spacing.xxxl },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  heroSection: { paddingTop: 80, paddingBottom: Spacing.xl },
  heroContent: { alignItems: 'center', paddingHorizontal: Spacing.lg },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  avatarText: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.heavy,
    color: '#FFF',
  },
  profileName: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.heavy,
    color: '#FFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  profileAge: {
    fontSize: Typography.sizes.md,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: Spacing.md,
  },
  heroBadges: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  bloodBadge: {
    backgroundColor: 'rgba(255,107,107,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,107,107,0.3)',
  },
  bloodBadgeText: { fontSize: Typography.sizes.sm, color: '#FF9999', fontWeight: Typography.weights.semibold },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  heroBadgeText: { fontSize: Typography.sizes.sm, color: 'rgba(255,255,255,0.7)', fontWeight: Typography.weights.medium },
  heroActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  heroAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroActionText: {
    fontSize: Typography.sizes.xs,
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
  },

  medCard: {
    margin: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  medCardTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  medCardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
    marginBottom: Spacing.md,
  },
  sectionLink: {
    fontSize: Typography.sizes.sm,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },

  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  allergyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.warning + '40',
  },
  allergyChipText: {
    fontSize: Typography.sizes.xs,
    color: Colors.warning,
    fontWeight: Typography.weights.semibold,
  },
  conditionChip: {
    backgroundColor: Colors.errorLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.error + '30',
  },
  conditionChipText: {
    fontSize: Typography.sizes.xs,
    color: Colors.error,
    fontWeight: Typography.weights.medium,
  },

  medItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  medItemIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medItemContent: { flex: 1 },
  medItemName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  medItemDetail: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
  },

  emergencyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.errorLight,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.error + '30',
  },
  emergencyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.error + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyInfo: { flex: 1 },
  emergencyName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.error,
  },
  emergencyPhone: {
    fontSize: Typography.sizes.sm,
    color: Colors.error,
    opacity: 0.8,
  },

  emptyEvents: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.accentMuted,
    borderRadius: Radius.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.accent + '30',
    borderStyle: 'dashed',
  },
  emptyEventsText: {
    fontSize: Typography.sizes.sm,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },

  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  eventDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  eventContent: { flex: 1 },
  eventTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    marginBottom: 2,
  },
  eventDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
});
