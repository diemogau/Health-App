import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { MedicalEvent } from '../../types';

const EVENT_CONFIG: Record<string, { icon: string; color: string; label: string; gradient: string[] }> = {
  illness: { icon: 'thermometer', color: '#FF6B6B', label: 'Enfermedad', gradient: ['#FF6B6B', '#FF4757'] },
  surgery: { icon: 'cut', color: '#E91E63', label: 'Cirugía', gradient: ['#E91E63', '#C2185B'] },
  hospitalization: { icon: 'business', color: '#FF5722', label: 'Internación', gradient: ['#FF5722', '#E64A19'] },
  vaccine: { icon: 'shield-checkmark', color: '#00D9A6', label: 'Vacuna', gradient: ['#00D9A6', '#00B894'] },
  sports_injury: { icon: 'fitness', color: '#FF9800', label: 'Lesión deportiva', gradient: ['#FF9800', '#F57C00'] },
  medication: { icon: 'medical', color: '#6C63FF', label: 'Medicamento', gradient: ['#6C63FF', '#5A52D5'] },
  allergy: { icon: 'warning', color: '#F59E0B', label: 'Alergia', gradient: ['#F59E0B', '#D97706'] },
  accident: { icon: 'alert-circle', color: '#EF4444', label: 'Accidente', gradient: ['#EF4444', '#DC2626'] },
  lab_result: { icon: 'flask', color: '#3B82F6', label: 'Análisis', gradient: ['#3B82F6', '#2563EB'] },
  pregnancy: { icon: 'heart', color: '#EC4899', label: 'Embarazo', gradient: ['#EC4899', '#DB2777'] },
  pediatric_checkup: { icon: 'star', color: '#00D9A6', label: 'Control pediátrico', gradient: ['#00D9A6', '#00B894'] },
  dental: { icon: 'happy', color: '#06B6D4', label: 'Dental', gradient: ['#06B6D4', '#0284C7'] },
  other: { icon: 'document-text', color: '#64748B', label: 'Otro', gradient: ['#64748B', '#475569'] },
};

const SEVERITY_CONFIG = {
  mild: { label: 'Leve', color: Colors.success },
  moderate: { label: 'Moderado', color: Colors.warning },
  severe: { label: 'Severo', color: Colors.error },
  critical: { label: 'Crítico', color: '#7F1D1D' },
};

export default function EventDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<MedicalEvent | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (id) loadEvent();
  }, [id]);

  const loadEvent = async () => {
    const { data } = await supabase.from('medical_events').select('*').eq('id', id).single();
    if (data) setEvent(data);
    setIsLoading(false);
  };

  const handleDelete = () => {
    Alert.alert('Eliminar evento', '¿Estás seguro de eliminar este evento médico?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('medical_events').delete().eq('id', id);
          router.back();
        },
      },
    ]);
  };

  if (!event) {
    return (
      <View style={styles.loadingContainer}>
        <Ionicons name="document-text" size={40} color={Colors.textTertiary} />
        <Text style={styles.loadingText}>{isLoading ? 'Cargando...' : 'Evento no encontrado'}</Text>
      </View>
    );
  }

  const config = EVENT_CONFIG[event.event_type] || EVENT_CONFIG.other;
  const formatDate = (d: string) => new Date(d).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* Hero */}
        <LinearGradient colors={config.gradient as any} style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name={config.icon as any} size={40} color="#FFF" />
          </View>
          <Text style={styles.heroLabel}>{config.label}</Text>
          <Text style={styles.heroTitle}>{event.title}</Text>
          <Text style={styles.heroDate}>{formatDate(event.date)}</Text>
          {event.severity && (
            <View style={[styles.severityBadge, { backgroundColor: 'rgba(0,0,0,0.2)' }]}>
              <Text style={styles.severityText}>
                {SEVERITY_CONFIG[event.severity]?.label || event.severity}
              </Text>
            </View>
          )}
        </LinearGradient>

        {/* Actions Bar */}
        <View style={styles.actionsBar}>
          <TouchableOpacity style={styles.actionBarBtn}>
            <Ionicons name="share-outline" size={20} color={Colors.accent} />
            <Text style={styles.actionBarText}>Compartir</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBarBtn}>
            <Ionicons name="pencil-outline" size={20} color={Colors.accent} />
            <Text style={styles.actionBarText}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBarBtn, styles.actionBarBtnDanger]} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={20} color={Colors.error} />
            <Text style={[styles.actionBarText, { color: Colors.error }]}>Eliminar</Text>
          </TouchableOpacity>
        </View>

        {/* Details */}
        <View style={styles.card}>
          {event.diagnosis && (
            <DetailRow icon="medkit" label="Diagnóstico" value={event.diagnosis} />
          )}
          {event.doctor_name && (
            <DetailRow icon="person" label="Médico" value={event.doctor_name} />
          )}
          {event.hospital_name && (
            <DetailRow icon="business" label="Hospital / Clínica" value={event.hospital_name} />
          )}
          {event.end_date && (
            <DetailRow icon="calendar" label="Fecha fin" value={formatDate(event.end_date)} />
          )}
          {event.follow_up_date && (
            <DetailRow icon="alarm" label="Seguimiento" value={formatDate(event.follow_up_date)} />
          )}
          {event.is_ongoing && (
            <View style={styles.ongoingBadge}>
              <Ionicons name="time" size={14} color={Colors.warning} />
              <Text style={styles.ongoingText}>Evento en curso</Text>
            </View>
          )}
        </View>

        {event.symptoms?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Síntomas</Text>
            <View style={styles.chipRow}>
              {event.symptoms.map((s, i) => (
                <View key={i} style={styles.chip}>
                  <Text style={styles.chipText}>{s}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {event.medications?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Medicamentos indicados</Text>
            <View style={styles.chipRow}>
              {event.medications.map((m, i) => (
                <View key={i} style={[styles.chip, styles.chipMed]}>
                  <Ionicons name="medical" size={12} color={Colors.accent} />
                  <Text style={[styles.chipText, { color: Colors.accent }]}>{m}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {event.notes && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notas</Text>
            <View style={styles.notesCard}>
              <Text style={styles.notesText}>{event.notes}</Text>
            </View>
          </View>
        )}

        {event.tags?.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Etiquetas</Text>
            <View style={styles.chipRow}>
              {event.tags.map((tag, i) => (
                <View key={i} style={styles.tagChip}>
                  <Text style={styles.tagChipText}>#{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={detailStyles.row}>
      <View style={detailStyles.iconContainer}>
        <Ionicons name={icon as any} size={16} color={Colors.accent} />
      </View>
      <View style={detailStyles.content}>
        <Text style={detailStyles.label}>{label}</Text>
        <Text style={detailStyles.value}>{value}</Text>
      </View>
    </View>
  );
}

const detailStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, paddingTop: 4 },
  label: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
    marginBottom: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: Typography.sizes.md,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
    lineHeight: 22,
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { paddingBottom: Spacing.xxxl },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background,
  },
  loadingText: { fontSize: Typography.sizes.md, color: Colors.textSecondary },

  hero: {
    paddingTop: 80,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  heroLabel: {
    fontSize: Typography.sizes.sm,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: Typography.weights.medium,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.heavy,
    color: '#FFF',
    textAlign: 'center',
  },
  heroDate: {
    fontSize: Typography.sizes.sm,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
  },
  severityBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
    marginTop: 4,
  },
  severityText: { color: '#FFF', fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold },

  actionsBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  actionBarBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  actionBarBtnDanger: {},
  actionBarText: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.accent,
  },

  card: {
    margin: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  ongoingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.warningLight,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    marginTop: Spacing.sm,
  },
  ongoingText: {
    fontSize: Typography.sizes.sm,
    color: Colors.warning,
    fontWeight: Typography.weights.semibold,
  },

  section: { marginHorizontal: Spacing.lg, marginBottom: Spacing.lg },
  sectionTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipText: {
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    fontWeight: Typography.weights.medium,
  },
  chipMed: {
    backgroundColor: Colors.accentMuted,
    borderColor: Colors.accent + '30',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notesCard: {
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  notesText: {
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    lineHeight: 22,
  },
  tagChip: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  tagChipText: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: Typography.weights.medium,
  },
});
