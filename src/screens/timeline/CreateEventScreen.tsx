import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../lib/supabase';
import { EventType, Severity } from '../../types';

// ─── Event type configuration ─────────────────────────────────────────────────

const EVENT_TYPES: {
  value: EventType;
  label: string;
  icon: string;
  color: string;
}[] = [
  { value: 'illness', label: 'Enfermedad', icon: 'thermometer', color: '#FF6B6B' },
  { value: 'surgery', label: 'Cirugía', icon: 'cut', color: '#E91E63' },
  { value: 'hospitalization', label: 'Internación', icon: 'business', color: '#FF5722' },
  { value: 'vaccine', label: 'Vacuna', icon: 'shield-checkmark', color: '#00D9A6' },
  { value: 'sports_injury', label: 'Lesión deportiva', icon: 'fitness', color: '#FF9800' },
  { value: 'medication', label: 'Medicamento', icon: 'medical', color: '#6C63FF' },
  { value: 'allergy', label: 'Alergia', icon: 'warning', color: '#F59E0B' },
  { value: 'accident', label: 'Accidente', icon: 'alert-circle', color: '#EF4444' },
  { value: 'lab_result', label: 'Análisis', icon: 'flask', color: '#3B82F6' },
  { value: 'pregnancy', label: 'Embarazo', icon: 'heart', color: '#EC4899' },
  { value: 'pediatric_checkup', label: 'Control pediátrico', icon: 'star', color: '#00D9A6' },
  { value: 'dental', label: 'Dental', icon: 'happy', color: '#06B6D4' },
  { value: 'other', label: 'Otro', icon: 'document-text', color: '#64748B' },
];

const SEVERITY_OPTIONS: { value: Severity; label: string; color: string; icon: string }[] = [
  { value: 'mild', label: 'Leve', color: '#10B981', icon: 'checkmark-circle' },
  { value: 'moderate', label: 'Moderada', color: '#F59E0B', icon: 'alert-circle' },
  { value: 'severe', label: 'Grave', color: '#EF4444', icon: 'warning' },
  { value: 'critical', label: 'Crítica', color: '#7C3AED', icon: 'skull' },
];

// ─── Helper components ────────────────────────────────────────────────────────

function FormLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <Text style={labelStyles.label}>
      {label}
      {required && <Text style={labelStyles.required}> *</Text>}
    </Text>
  );
}

const labelStyles = StyleSheet.create({
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: Spacing.md,
  },
  required: { color: Colors.error },
});

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={sectionStyles.wrapper}>
      <Text style={sectionStyles.title}>{title}</Text>
      {subtitle && <Text style={sectionStyles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.sm },
  title: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
});

function ChipInput({
  placeholder,
  chips,
  onAdd,
  onRemove,
  color = Colors.accent,
}: {
  placeholder: string;
  chips: string[];
  onAdd: (val: string) => void;
  onRemove: (index: number) => void;
  color?: string;
}) {
  const [inputVal, setInputVal] = useState('');

  const handleAdd = () => {
    const trimmed = inputVal.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setInputVal('');
  };

  return (
    <View>
      <View style={chipStyles.row}>
        <TextInput
          style={chipStyles.input}
          value={inputVal}
          onChangeText={setInputVal}
          placeholder={placeholder}
          placeholderTextColor={Colors.textTertiary}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <TouchableOpacity style={[chipStyles.addBtn, { backgroundColor: color }]} onPress={handleAdd}>
          <Ionicons name="add" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
      {chips.length > 0 && (
        <View style={chipStyles.chips}>
          {chips.map((chip, i) => (
            <View key={i} style={[chipStyles.chip, { backgroundColor: color + '18', borderColor: color + '40' }]}>
              <Text style={[chipStyles.chipText, { color }]}>{chip}</Text>
              <TouchableOpacity onPress={() => onRemove(i)}>
                <Ionicons name="close-circle" size={16} color={color} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const chipStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: Typography.sizes.md,
    color: Colors.text,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
  },
});

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function CreateEventScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ profileId?: string; eventType?: string }>();
  const { user } = useAuthStore();

  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [eventType, setEventType] = useState<EventType>(
    (params.eventType as EventType) || 'illness'
  );
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [isOngoing, setIsOngoing] = useState(false);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [diagnosis, setDiagnosis] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [medications, setMedications] = useState<string[]>([]);
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);

  const selectedEventConfig = EVENT_TYPES.find((e) => e.value === eventType) || EVENT_TYPES[0];

  // Auto-fill title suggestion when event type changes
  useEffect(() => {
    if (!title) {
      setTitle(selectedEventConfig.label);
    }
  }, [eventType]);

  // ── Validation ──────────────────────────────────────────────────────────────

  const validate = (): string | null => {
    if (!params.profileId) return 'No se especificó un perfil.';
    if (!title.trim()) return 'El título del evento es obligatorio.';
    if (!date) return 'La fecha del evento es obligatoria.';
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'La fecha no es válida. Usá el formato AAAA-MM-DD.';
    if (d > new Date()) return 'La fecha no puede ser futura.';
    if (endDate) {
      const ed = new Date(endDate);
      if (isNaN(ed.getTime())) return 'La fecha de fin no es válida.';
      if (ed < d) return 'La fecha de fin debe ser posterior a la fecha de inicio.';
    }
    if (followUpDate) {
      const fd = new Date(followUpDate);
      if (isNaN(fd.getTime())) return 'La fecha de seguimiento no es válida.';
    }
    return null;
  };

  // ── Save ─────────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    const error = validate();
    if (error) {
      Alert.alert('Datos incompletos', error);
      return;
    }

    if (!user?.id) {
      Alert.alert('Error', 'No se encontró el usuario. Volvé a iniciar sesión.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        profile_id: params.profileId!,
        user_id: user.id,
        event_type: eventType,
        title: title.trim(),
        date,
        end_date: endDate || null,
        is_ongoing: isOngoing,
        symptoms,
        diagnosis: diagnosis.trim() || null,
        doctor_name: doctorName.trim() || null,
        hospital_name: hospitalName.trim() || null,
        severity: severity || null,
        medications,
        follow_up_date: followUpDate || null,
        notes: notes.trim() || null,
        tags,
        attachments: [],
      };

      const { data, error: supabaseError } = await supabase
        .from('medical_events')
        .insert(payload)
        .select()
        .single();

      if (supabaseError) throw supabaseError;

      Alert.alert('Evento guardado', `El evento "${title}" fue registrado correctamente.`, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'No se pudo guardar el evento. Intentá de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  // ── UI ───────────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nuevo evento médico</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── SECTION: Tipo de evento ───────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Tipo de evento" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.eventTypeScroll}
            >
              {EVENT_TYPES.map((et) => {
                const isActive = eventType === et.value;
                return (
                  <TouchableOpacity
                    key={et.value}
                    style={[
                      styles.eventTypeChip,
                      isActive && { backgroundColor: et.color, borderColor: et.color },
                    ]}
                    onPress={() => setEventType(et.value)}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.eventTypeIcon,
                        { backgroundColor: isActive ? 'rgba(255,255,255,0.25)' : et.color + '18' },
                      ]}
                    >
                      <Ionicons
                        name={et.icon as any}
                        size={18}
                        color={isActive ? '#FFF' : et.color}
                      />
                    </View>
                    <Text style={[styles.eventTypeLabel, isActive && { color: '#FFF' }]}>
                      {et.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Selected type indicator */}
            <View style={[styles.selectedTypeBar, { backgroundColor: selectedEventConfig.color + '15' }]}>
              <Ionicons name={selectedEventConfig.icon as any} size={16} color={selectedEventConfig.color} />
              <Text style={[styles.selectedTypeText, { color: selectedEventConfig.color }]}>
                {selectedEventConfig.label} seleccionada
              </Text>
            </View>
          </View>

          {/* ── SECTION: Información principal ───────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Información principal" />

            <FormLabel label="Título del evento" required />
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Ej: Gripe con fiebre alta"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="sentences"
            />

            <View style={styles.row2Col}>
              <View style={{ flex: 1 }}>
                <FormLabel label="Fecha de inicio" required />
                <TextInput
                  style={styles.input}
                  value={date}
                  onChangeText={setDate}
                  placeholder="AAAA-MM-DD"
                  placeholderTextColor={Colors.textTertiary}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormLabel label="Fecha de fin" />
                <TextInput
                  style={[styles.input, isOngoing && styles.inputDisabled]}
                  value={isOngoing ? '—' : endDate}
                  onChangeText={setEndDate}
                  placeholder="AAAA-MM-DD"
                  placeholderTextColor={Colors.textTertiary}
                  keyboardType="numeric"
                  editable={!isOngoing}
                />
              </View>
            </View>

            {/* Ongoing toggle */}
            <TouchableOpacity
              style={styles.toggleRow}
              onPress={() => {
                setIsOngoing(!isOngoing);
                if (!isOngoing) setEndDate('');
              }}
            >
              <View style={[styles.toggle, isOngoing && styles.toggleActive]}>
                {isOngoing && <Ionicons name="checkmark" size={14} color="#FFF" />}
              </View>
              <Text style={styles.toggleLabel}>Evento en curso (sin fecha de fin)</Text>
            </TouchableOpacity>
          </View>

          {/* ── SECTION: Síntomas ─────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Síntomas" subtitle="Agregá los síntomas presentes" />
            <ChipInput
              placeholder="Ej: fiebre, dolor de cabeza..."
              chips={symptoms}
              onAdd={(v) => setSymptoms((prev) => [...prev, v])}
              onRemove={(i) => setSymptoms((prev) => prev.filter((_, idx) => idx !== i))}
              color="#FF6B6B"
            />
          </View>

          {/* ── SECTION: Diagnóstico y atención ──────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Diagnóstico y atención médica" />

            <FormLabel label="Diagnóstico" />
            <TextInput
              style={[styles.input, styles.textArea]}
              value={diagnosis}
              onChangeText={setDiagnosis}
              placeholder="Diagnóstico médico o descripción de la consulta..."
              placeholderTextColor={Colors.textTertiary}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />

            <FormLabel label="Médico/a tratante" />
            <TextInput
              style={styles.input}
              value={doctorName}
              onChangeText={setDoctorName}
              placeholder="Ej: Dr. Carlos López"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="words"
            />

            <FormLabel label="Hospital / Clínica / Centro médico" />
            <TextInput
              style={styles.input}
              value={hospitalName}
              onChangeText={setHospitalName}
              placeholder="Ej: Hospital Italiano"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="words"
            />
          </View>

          {/* ── SECTION: Severidad ────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Severidad" subtitle="Indicá la gravedad del evento" />
            <View style={styles.severityRow}>
              {SEVERITY_OPTIONS.map((opt) => {
                const isActive = severity === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.severityPill,
                      isActive && { backgroundColor: opt.color, borderColor: opt.color },
                    ]}
                    onPress={() => setSeverity(isActive ? null : opt.value)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={16}
                      color={isActive ? '#FFF' : opt.color}
                    />
                    <Text style={[styles.severityText, isActive && { color: '#FFF' }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ── SECTION: Medicamentos ─────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader
              title="Medicamentos indicados"
              subtitle="Medicamentos recetados o administrados"
            />
            <ChipInput
              placeholder="Ej: Ibuprofeno 400mg..."
              chips={medications}
              onAdd={(v) => setMedications((prev) => [...prev, v])}
              onRemove={(i) => setMedications((prev) => prev.filter((_, idx) => idx !== i))}
              color={Colors.accent}
            />
          </View>

          {/* ── SECTION: Seguimiento ─────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Seguimiento" />

            <FormLabel label="Fecha de próxima consulta" />
            <View style={styles.followUpRow}>
              <Ionicons name="calendar-outline" size={18} color={Colors.textTertiary} style={styles.followUpIcon} />
              <TextInput
                style={[styles.input, styles.followUpInput]}
                value={followUpDate}
                onChangeText={setFollowUpDate}
                placeholder="AAAA-MM-DD"
                placeholderTextColor={Colors.textTertiary}
                keyboardType="numeric"
              />
            </View>
          </View>

          {/* ── SECTION: Tags ─────────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Etiquetas" subtitle="Palabras clave para búsqueda rápida" />
            <ChipInput
              placeholder="Ej: pediatría, urgencias..."
              chips={tags}
              onAdd={(v) => setTags((prev) => [...prev, v])}
              onRemove={(i) => setTags((prev) => prev.filter((_, idx) => idx !== i))}
              color={Colors.teal}
            />
          </View>

          {/* ── SECTION: Notas ────────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Notas adicionales" />
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Observaciones, evolución, indicaciones especiales..."
              placeholderTextColor={Colors.textTertiary}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* ── Save button ─────────────────────────────────────────────────── */}
          <TouchableOpacity
            style={styles.saveButtonWrapper}
            onPress={handleSave}
            disabled={isSaving}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={[selectedEventConfig.color, selectedEventConfig.color + 'CC']}
              style={styles.saveButton}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {isSaving ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <>
                  <Ionicons name={selectedEventConfig.icon as any} size={20} color="#FFF" />
                  <Text style={styles.saveButtonText}>Guardar evento</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },

  scrollContent: {
    paddingBottom: Spacing.xxxl,
  },

  section: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.sm,
  },

  // Event type selector
  eventTypeScroll: {
    gap: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  eventTypeChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
    minWidth: 80,
  },
  eventTypeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTypeLabel: {
    fontSize: 11,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  selectedTypeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  selectedTypeText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },

  // Inputs
  input: {
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: Typography.sizes.md,
    color: Colors.text,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  textArea: {
    minHeight: 90,
    paddingTop: 12,
  },

  row2Col: {
    flexDirection: 'row',
    gap: Spacing.md,
  },

  // Ongoing toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  toggle: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceSecondary,
  },
  toggleActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  toggleLabel: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },

  // Severity
  severityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  severityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  severityText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },

  // Follow-up date
  followUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  followUpIcon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  followUpInput: {
    flex: 1,
    paddingLeft: 38,
  },

  // Save button
  saveButtonWrapper: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xl,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
  },

  // Shared
  teal: { color: Colors.teal },
});
