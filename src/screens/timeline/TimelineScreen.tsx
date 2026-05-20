import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { MedicalEvent, EventType } from '../../types';

const EVENT_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  illness: { icon: 'thermometer', color: '#FF6B6B', label: 'Enfermedad' },
  surgery: { icon: 'cut', color: '#E91E63', label: 'Cirugía' },
  hospitalization: { icon: 'business', color: '#FF5722', label: 'Internación' },
  vaccine: { icon: 'shield-checkmark', color: '#00D9A6', label: 'Vacuna' },
  sports_injury: { icon: 'fitness', color: '#FF9800', label: 'Lesión deportiva' },
  medication: { icon: 'medical', color: '#6C63FF', label: 'Medicamento' },
  allergy: { icon: 'warning', color: '#F59E0B', label: 'Alergia' },
  accident: { icon: 'alert-circle', color: '#EF4444', label: 'Accidente' },
  lab_result: { icon: 'flask', color: '#3B82F6', label: 'Análisis' },
  pregnancy: { icon: 'heart', color: '#EC4899', label: 'Embarazo' },
  pediatric_checkup: { icon: 'star', color: '#00D9A6', label: 'Control pediátrico' },
  dental: { icon: 'happy', color: '#06B6D4', label: 'Dental' },
  other: { icon: 'document-text', color: '#64748B', label: 'Otro' },
};

function groupEventsByYear(events: MedicalEvent[]) {
  const groups: Record<string, MedicalEvent[]> = {};
  events.forEach((event) => {
    const year = new Date(event.date).getFullYear().toString();
    if (!groups[year]) groups[year] = [];
    groups[year].push(event);
  });
  return Object.entries(groups).sort(([a], [b]) => parseInt(b) - parseInt(a));
}

export default function TimelineScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ profileId?: string }>();
  const { user } = useAuthStore();
  const { profiles, activeProfile } = useProfileStore();
  const [events, setEvents] = useState<MedicalEvent[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  const currentProfileId = params.profileId || selectedProfileId || activeProfile?.id || profiles[0]?.id;
  const currentProfile = profiles.find((p) => p.id === currentProfileId);

  useEffect(() => {
    if (currentProfileId) loadEvents(currentProfileId);
  }, [currentProfileId, filterType]);

  const loadEvents = async (profileId: string) => {
    let query = supabase
      .from('medical_events')
      .select('*')
      .eq('profile_id', profileId)
      .order('date', { ascending: false });

    if (filterType !== 'all') {
      query = query.eq('event_type', filterType);
    }

    const { data } = await query;
    if (data) setEvents(data);
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    if (currentProfileId) await loadEvents(currentProfileId);
    setIsRefreshing(false);
  };

  const groupedEvents = groupEventsByYear(events);
  const filterOptions = ['all', 'illness', 'surgery', 'vaccine', 'lab_result', 'medication'];

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('es-AR', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Timeline</Text>
        {currentProfile && (
          <Text style={styles.profileName}>{currentProfile.full_name}</Text>
        )}
        {currentProfileId && (
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => router.push(`/timeline/create?profileId=${currentProfileId}`)}
          >
            <Ionicons name="add" size={24} color="#FFF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Profile Selector */}
      {profiles.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.profileSelector}
        >
          {profiles.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.profileTab,
                currentProfileId === p.id && styles.profileTabActive,
              ]}
              onPress={() => setSelectedProfileId(p.id)}
            >
              <Text style={[
                styles.profileTabText,
                currentProfileId === p.id && styles.profileTabTextActive,
              ]}>
                {p.nickname || p.full_name.split(' ')[0]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
      >
        {filterOptions.map((type) => {
          const config = type === 'all'
            ? { label: 'Todos', color: Colors.accent }
            : { label: EVENT_CONFIG[type]?.label || type, color: EVENT_CONFIG[type]?.color || Colors.accent };
          return (
            <TouchableOpacity
              key={type}
              style={[
                styles.filterChip,
                filterType === type && { backgroundColor: config.color, borderColor: config.color },
              ]}
              onPress={() => setFilterType(type)}
            >
              {type !== 'all' && (
                <Ionicons
                  name={EVENT_CONFIG[type]?.icon as any}
                  size={14}
                  color={filterType === type ? '#FFF' : config.color}
                />
              )}
              <Text style={[
                styles.filterChipText,
                filterType === type && styles.filterChipTextActive,
              ]}>
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {events.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="time-outline" size={60} color={Colors.textTertiary} />
            <Text style={styles.emptyTitle}>Sin eventos registrados</Text>
            <Text style={styles.emptySubtitle}>
              {filterType !== 'all'
                ? 'No hay eventos de este tipo'
                : 'Empezá a construir el historial médico'}
            </Text>
            {currentProfileId && filterType === 'all' && (
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => router.push(`/timeline/create?profileId=${currentProfileId}`)}
              >
                <Text style={styles.emptyButtonText}>+ Agregar primer evento</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          groupedEvents.map(([year, yearEvents]) => (
            <View key={year} style={styles.yearGroup}>
              <View style={styles.yearHeader}>
                <Text style={styles.yearText}>{year}</Text>
                <View style={styles.yearLine} />
                <Text style={styles.yearCount}>{yearEvents.length}</Text>
              </View>

              <View style={styles.eventsContainer}>
                {yearEvents.map((event, index) => {
                  const config = EVENT_CONFIG[event.event_type] || EVENT_CONFIG.other;
                  const isLast = index === yearEvents.length - 1;
                  return (
                    <View key={event.id} style={styles.eventRow}>
                      {/* Timeline line */}
                      <View style={styles.timelineCol}>
                        <View style={[styles.dot, { backgroundColor: config.color }]} />
                        {!isLast && <View style={[styles.line, { backgroundColor: config.color + '30' }]} />}
                      </View>

                      {/* Event card */}
                      <TouchableOpacity
                        style={styles.eventCard}
                        onPress={() => router.push(`/timeline/${event.id}`)}
                        activeOpacity={0.85}
                      >
                        <View style={styles.eventCardTop}>
                          <View style={[styles.eventIconContainer, { backgroundColor: config.color + '15' }]}>
                            <Ionicons name={config.icon as any} size={16} color={config.color} />
                          </View>
                          <View style={styles.eventCardContent}>
                            <Text style={styles.eventTitle}>{event.title}</Text>
                            <Text style={styles.eventDate}>{formatDate(event.date)}</Text>
                          </View>
                          <View style={[styles.eventTypeBadge, { backgroundColor: config.color + '15' }]}>
                            <Text style={[styles.eventTypeText, { color: config.color }]}>
                              {config.label}
                            </Text>
                          </View>
                        </View>

                        {event.diagnosis && (
                          <Text style={styles.eventDiagnosis} numberOfLines={2}>
                            {event.diagnosis}
                          </Text>
                        )}

                        {event.symptoms?.length > 0 && (
                          <View style={styles.symptomsRow}>
                            {event.symptoms.slice(0, 3).map((s, i) => (
                              <View key={i} style={styles.symptomChip}>
                                <Text style={styles.symptomText}>{s}</Text>
                              </View>
                            ))}
                            {event.symptoms.length > 3 && (
                              <Text style={styles.moreSymptoms}>+{event.symptoms.length - 3}</Text>
                            )}
                          </View>
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.heavy,
    color: Colors.text,
    flex: 1,
  },
  profileName: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSelector: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  profileTab: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  profileTabActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  profileTabText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  profileTabTextActive: { color: '#FFF' },
  filterScroll: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  filterChipText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  filterChipTextActive: { color: '#FFF' },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: Spacing.xxxl,
    gap: Spacing.md,
  },
  emptyTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
  },
  emptySubtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  emptyButton: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  emptyButtonText: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.sm,
  },
  yearGroup: { marginBottom: Spacing.xl },
  yearHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  yearText: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.heavy,
    color: Colors.text,
  },
  yearLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  yearCount: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  eventsContainer: { gap: 0 },
  eventRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  timelineCol: {
    width: 20,
    alignItems: 'center',
    paddingTop: 16,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 4,
  },
  line: {
    width: 2,
    flex: 1,
    minHeight: 20,
    marginBottom: -4,
  },
  eventCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.sm,
  },
  eventCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  eventIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventCardContent: { flex: 1 },
  eventTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: 2,
  },
  eventDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
  },
  eventTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  eventTypeText: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
  },
  eventDiagnosis: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    lineHeight: 18,
  },
  symptomsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: Spacing.sm,
  },
  symptomChip: {
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  symptomText: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  moreSymptoms: {
    fontSize: 10,
    color: Colors.textTertiary,
    alignSelf: 'center',
  },
});
