import React, { useEffect, useState, useRef } from 'react';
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
import { useProfileStore } from '../../store/useProfileStore';
import {
  BloodType,
  Sex,
  RelationType,
  ActivityLevel,
  FamilyProfile,
} from '../../types';

// ─── Option sets ─────────────────────────────────────────────────────────────

const RELATION_OPTIONS: { value: RelationType; label: string; icon: string; color: string }[] = [
  { value: 'self', label: 'Yo', icon: 'person', color: '#6C63FF' },
  { value: 'child', label: 'Hijo/a', icon: 'happy', color: '#00D9A6' },
  { value: 'partner', label: 'Pareja', icon: 'heart', color: '#FF6B6B' },
  { value: 'parent', label: 'Padre/Madre', icon: 'people', color: '#F59E0B' },
  { value: 'sibling', label: 'Hermano/a', icon: 'people-circle', color: '#3B82F6' },
  { value: 'other', label: 'Otro', icon: 'person-add', color: '#64748B' },
];

const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Femenino' },
  { value: 'other', label: 'Otro' },
  { value: 'prefer_not_to_say', label: 'Prefiero no decir' },
];

const BLOOD_TYPES: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; icon: string }[] = [
  { value: 'sedentary', label: 'Sedentario', icon: 'bed' },
  { value: 'lightly_active', label: 'Poco activo', icon: 'walk' },
  { value: 'moderately_active', label: 'Moderado', icon: 'bicycle' },
  { value: 'very_active', label: 'Muy activo', icon: 'barbell' },
  { value: 'athlete', label: 'Atleta', icon: 'trophy' },
];

const ALCOHOL_OPTIONS: { value: FamilyProfile['alcohol_consumption']; label: string }[] = [
  { value: 'none', label: 'No consume' },
  { value: 'occasional', label: 'Ocasional' },
  { value: 'moderate', label: 'Moderado' },
  { value: 'heavy', label: 'Frecuente' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={sectionHeaderStyles.container}>
      <Text style={sectionHeaderStyles.title}>{title}</Text>
      {subtitle && <Text style={sectionHeaderStyles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const sectionHeaderStyles = StyleSheet.create({
  container: { marginBottom: Spacing.md },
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

function FormLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <Text style={formLabelStyles.label}>
      {label}
      {required && <Text style={formLabelStyles.required}> *</Text>}
    </Text>
  );
}

const formLabelStyles = StyleSheet.create({
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: Spacing.md,
  },
  required: { color: Colors.error },
});

// ─── Chip list (allergies / conditions) ──────────────────────────────────────

function ChipInput({
  label,
  placeholder,
  chips,
  onAdd,
  onRemove,
  color = Colors.accent,
}: {
  label: string;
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
      <FormLabel label={label} />
      <View style={chipInputStyles.row}>
        <TextInput
          style={chipInputStyles.input}
          value={inputVal}
          onChangeText={setInputVal}
          placeholder={placeholder}
          placeholderTextColor={Colors.textTertiary}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <TouchableOpacity style={[chipInputStyles.addBtn, { backgroundColor: color }]} onPress={handleAdd}>
          <Ionicons name="add" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
      {chips.length > 0 && (
        <View style={chipInputStyles.chips}>
          {chips.map((chip, i) => (
            <View key={i} style={[chipInputStyles.chip, { backgroundColor: color + '18', borderColor: color + '40' }]}>
              <Text style={[chipInputStyles.chipText, { color }]}>{chip}</Text>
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

const chipInputStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: Colors.surface,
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

export default function CreateProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ profileId?: string }>();
  const isEditing = !!params.profileId;

  const { user } = useAuthStore();
  const { createProfile, updateProfile, profiles } = useProfileStore();

  const [isSaving, setIsSaving] = useState(false);

  // Form state
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [sex, setSex] = useState<Sex>('prefer_not_to_say');
  const [bloodType, setBloodType] = useState<BloodType>('Unknown');
  const [relationType, setRelationType] = useState<RelationType>('self');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [allergies, setAllergies] = useState<string[]>([]);
  const [chronicConditions, setChronicConditions] = useState<string[]>([]);
  const [frequentMedications, setFrequentMedications] = useState<string[]>([]);
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('sedentary');
  const [isSmoker, setIsSmoker] = useState(false);
  const [alcoholConsumption, setAlcoholConsumption] = useState<FamilyProfile['alcohol_consumption']>('none');
  const [notes, setNotes] = useState('');

  // Load existing profile when editing
  useEffect(() => {
    if (isEditing && params.profileId) {
      const existing = profiles.find((p) => p.id === params.profileId);
      if (existing) {
        setFullName(existing.full_name);
        setNickname(existing.nickname || '');
        setDateOfBirth(existing.date_of_birth || '');
        setSex(existing.sex);
        setBloodType(existing.blood_type);
        setRelationType(existing.relation_type);
        setWeightKg(existing.weight_kg?.toString() || '');
        setHeightCm(existing.height_cm?.toString() || '');
        setAllergies(existing.allergies || []);
        setChronicConditions(existing.chronic_conditions || []);
        setFrequentMedications(existing.frequent_medications || []);
        setEmergencyContactName(existing.emergency_contact_name || '');
        setEmergencyContactPhone(existing.emergency_contact_phone || '');
        setActivityLevel(existing.activity_level);
        setIsSmoker(existing.is_smoker);
        setAlcoholConsumption(existing.alcohol_consumption);
        setNotes(existing.notes || '');
      }
    }
  }, [isEditing, params.profileId]);

  // ── Validation ──────────────────────────────────────────────────────────────

  const validate = (): string | null => {
    if (!fullName.trim()) return 'El nombre completo es obligatorio.';
    if (dateOfBirth) {
      const d = new Date(dateOfBirth);
      if (isNaN(d.getTime())) return 'La fecha de nacimiento no es válida. Usá el formato AAAA-MM-DD.';
      if (d > new Date()) return 'La fecha de nacimiento no puede ser futura.';
    }
    if (weightKg && (isNaN(Number(weightKg)) || Number(weightKg) <= 0)) {
      return 'El peso debe ser un número positivo.';
    }
    if (heightCm && (isNaN(Number(heightCm)) || Number(heightCm) <= 0)) {
      return 'La altura debe ser un número positivo.';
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
        user_id: user.id,
        full_name: fullName.trim(),
        nickname: nickname.trim() || undefined,
        date_of_birth: dateOfBirth || undefined,
        sex,
        blood_type: bloodType,
        relation_type: relationType,
        weight_kg: weightKg ? Number(weightKg) : undefined,
        height_cm: heightCm ? Number(heightCm) : undefined,
        allergies,
        chronic_conditions: chronicConditions,
        frequent_medications: frequentMedications,
        emergency_contact_name: emergencyContactName.trim() || undefined,
        emergency_contact_phone: emergencyContactPhone.trim() || undefined,
        activity_level: activityLevel,
        is_smoker: isSmoker,
        alcohol_consumption: alcoholConsumption,
        notes: notes.trim() || undefined,
      };

      if (isEditing && params.profileId) {
        await updateProfile(params.profileId, payload);
        Alert.alert('Listo', 'Perfil actualizado correctamente.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      } else {
        await createProfile(payload as any);
        Alert.alert('Listo', 'Perfil creado correctamente.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'No se pudo guardar el perfil. Intentá de nuevo.');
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
        <Text style={styles.headerTitle}>
          {isEditing ? 'Editar perfil' : 'Nuevo perfil'}
        </Text>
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
          {/* ── SECTION: Identidad ─────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Identidad" subtitle="Información básica del perfil" />

            <FormLabel label="Nombre completo" required />
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Ej: María García"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="words"
            />

            <FormLabel label="Apodo (opcional)" />
            <TextInput
              style={styles.input}
              value={nickname}
              onChangeText={setNickname}
              placeholder="Ej: Maru"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="words"
            />

            <FormLabel label="Relación" required />
            <View style={styles.pillGrid}>
              {RELATION_OPTIONS.map((opt) => {
                const isActive = relationType === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[
                      styles.relationPill,
                      isActive && { backgroundColor: opt.color, borderColor: opt.color },
                    ]}
                    onPress={() => setRelationType(opt.value)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={16}
                      color={isActive ? '#FFF' : opt.color}
                    />
                    <Text style={[styles.relationPillText, isActive && { color: '#FFF' }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ── SECTION: Datos personales ──────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Datos personales" />

            <FormLabel label="Fecha de nacimiento" />
            <TextInput
              style={styles.input}
              value={dateOfBirth}
              onChangeText={setDateOfBirth}
              placeholder="AAAA-MM-DD"
              placeholderTextColor={Colors.textTertiary}
              keyboardType="numeric"
            />

            <FormLabel label="Sexo biológico" />
            <View style={styles.pillRow}>
              {SEX_OPTIONS.map((opt) => {
                const isActive = sex === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.pill, isActive && styles.pillActive]}
                    onPress={() => setSex(opt.value)}
                  >
                    <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <FormLabel label="Grupo sanguíneo" />
            <View style={styles.pillRow}>
              {BLOOD_TYPES.map((bt) => {
                const isActive = bloodType === bt;
                return (
                  <TouchableOpacity
                    key={bt}
                    style={[
                      styles.pill,
                      isActive && { backgroundColor: '#FF6B6B', borderColor: '#FF6B6B' },
                    ]}
                    onPress={() => setBloodType(bt)}
                  >
                    <Text style={[styles.pillText, isActive && { color: '#FFF', fontWeight: Typography.weights.bold }]}>
                      {bt === 'Unknown' ? '?' : bt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.row2Col}>
              <View style={{ flex: 1 }}>
                <FormLabel label="Peso (kg)" />
                <TextInput
                  style={styles.input}
                  value={weightKg}
                  onChangeText={setWeightKg}
                  placeholder="70"
                  placeholderTextColor={Colors.textTertiary}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormLabel label="Altura (cm)" />
                <TextInput
                  style={styles.input}
                  value={heightCm}
                  onChangeText={setHeightCm}
                  placeholder="170"
                  placeholderTextColor={Colors.textTertiary}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          </View>

          {/* ── SECTION: Historial médico ──────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader
              title="Historial médico"
              subtitle="Información clínica relevante"
            />

            <ChipInput
              label="Alergias"
              placeholder="Ej: Penicilina, mariscos..."
              chips={allergies}
              onAdd={(v) => setAllergies((prev) => [...prev, v])}
              onRemove={(i) => setAllergies((prev) => prev.filter((_, idx) => idx !== i))}
              color="#F59E0B"
            />

            <ChipInput
              label="Condiciones crónicas"
              placeholder="Ej: Diabetes, asma..."
              chips={chronicConditions}
              onAdd={(v) => setChronicConditions((prev) => [...prev, v])}
              onRemove={(i) => setChronicConditions((prev) => prev.filter((_, idx) => idx !== i))}
              color="#EF4444"
            />

            <ChipInput
              label="Medicamentos frecuentes"
              placeholder="Ej: Metformina 500mg..."
              chips={frequentMedications}
              onAdd={(v) => setFrequentMedications((prev) => [...prev, v])}
              onRemove={(i) => setFrequentMedications((prev) => prev.filter((_, idx) => idx !== i))}
              color={Colors.accent}
            />
          </View>

          {/* ── SECTION: Contacto de emergencia ───────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader
              title="Contacto de emergencia"
              subtitle="Persona a contactar en caso de urgencia"
            />

            <FormLabel label="Nombre del contacto" />
            <TextInput
              style={styles.input}
              value={emergencyContactName}
              onChangeText={setEmergencyContactName}
              placeholder="Ej: Juan García"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="words"
            />

            <FormLabel label="Teléfono del contacto" />
            <TextInput
              style={styles.input}
              value={emergencyContactPhone}
              onChangeText={setEmergencyContactPhone}
              placeholder="+54 9 11 1234-5678"
              placeholderTextColor={Colors.textTertiary}
              keyboardType="phone-pad"
            />
          </View>

          {/* ── SECTION: Hábitos ──────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Hábitos de vida" />

            <FormLabel label="Nivel de actividad física" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.activityScroll}
            >
              {ACTIVITY_OPTIONS.map((opt) => {
                const isActive = activityLevel === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.activityPill, isActive && styles.activityPillActive]}
                    onPress={() => setActivityLevel(opt.value)}
                  >
                    <Ionicons
                      name={opt.icon as any}
                      size={18}
                      color={isActive ? '#FFF' : Colors.textSecondary}
                    />
                    <Text style={[styles.activityPillText, isActive && styles.activityPillTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <FormLabel label="Consumo de alcohol" />
            <View style={styles.pillRow}>
              {ALCOHOL_OPTIONS.map((opt) => {
                const isActive = alcoholConsumption === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.pill, isActive && styles.pillActive]}
                    onPress={() => setAlcoholConsumption(opt.value)}
                  >
                    <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <FormLabel label="Tabaquismo" />
            <View style={styles.pillRow}>
              <TouchableOpacity
                style={[styles.pill, !isSmoker && styles.pillActive]}
                onPress={() => setIsSmoker(false)}
              >
                <Text style={[styles.pillText, !isSmoker && styles.pillTextActive]}>No fumador/a</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, isSmoker && { backgroundColor: '#EF4444', borderColor: '#EF4444' }]}
                onPress={() => setIsSmoker(true)}
              >
                <Text style={[styles.pillText, isSmoker && { color: '#FFF', fontWeight: Typography.weights.semibold }]}>
                  Fumador/a
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── SECTION: Notas ─────────────────────────────────────────────── */}
          <View style={styles.section}>
            <SectionHeader title="Notas adicionales" />
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Información adicional sobre este perfil..."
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
              colors={['#6C63FF', '#8B7FFF']}
              style={styles.saveButton}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              {isSaving ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <>
                  <Ionicons name={isEditing ? 'checkmark-circle' : 'person-add'} size={20} color="#FFF" />
                  <Text style={styles.saveButtonText}>
                    {isEditing ? 'Guardar cambios' : 'Crear perfil'}
                  </Text>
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

  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },

  row2Col: {
    flexDirection: 'row',
    gap: Spacing.md,
  },

  // Relation pills (grid)
  pillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  relationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  relationPillText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },

  // Generic pill row
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  pillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  pillText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  pillTextActive: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
  },

  // Activity level horizontal pills
  activityScroll: {
    gap: Spacing.sm,
    paddingBottom: 4,
  },
  activityPill: {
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
  activityPillActive: {
    backgroundColor: Colors.teal,
    borderColor: Colors.teal,
  },
  activityPillText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  activityPillTextActive: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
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
});
