import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Share as RNShare,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import * as Sharing from 'expo-sharing';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { FamilyProfile, Medication } from '../../types';

// ─── Emergency data shape encoded in QR ──────────────────────────────────────
interface EmergencyQRData {
  name: string;
  blood_type: string;
  allergies: string[];
  chronic_conditions: string[];
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  medications: { name: string; dose?: string; frequency?: string }[];
  generated_at: string;
  app: string;
}

// ─── Info Chip ────────────────────────────────────────────────────────────────
function InfoChip({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <View style={[styles.infoChip, { backgroundColor: bg, borderColor: color + '30' }]}>
      <Text style={[styles.infoChipText, { color }]}>{label}</Text>
    </View>
  );
}

// ─── Section card ─────────────────────────────────────────────────────────────
function SectionCard({ title, icon, iconColor, children }: {
  title: string;
  icon: string;
  iconColor: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={[styles.sectionIcon, { backgroundColor: iconColor + '15' }]}>
          <Ionicons name={icon as any} size={16} color={iconColor} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function EmergencyQRScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ profileId: string }>();
  const { profiles } = useProfileStore();

  const [profile, setProfile] = useState<FamilyProfile | null>(null);
  const [activeMeds, setActiveMeds] = useState<Medication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSharing, setIsSharing] = useState(false);

  const qrRef = useRef<any>(null);

  // ── Load data ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const profileId = params.profileId;
    if (!profileId) return;

    const found = profiles.find((p) => p.id === profileId);
    if (found) {
      setProfile(found);
      loadMedications(profileId);
    } else {
      // Fetch from supabase if not in store
      supabase
        .from('family_profiles')
        .select('*')
        .eq('id', profileId)
        .single()
        .then(({ data }) => {
          if (data) {
            setProfile(data);
            loadMedications(profileId);
          }
        });
    }
  }, [params.profileId]);

  const loadMedications = async (profileId: string) => {
    try {
      const { data } = await supabase
        .from('medications')
        .select('*')
        .eq('profile_id', profileId)
        .eq('status', 'active');
      setActiveMeds(data || []);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Build QR payload ───────────────────────────────────────────────────────
  const buildQRData = (): string => {
    if (!profile) return '';
    const data: EmergencyQRData = {
      name: profile.full_name,
      blood_type: profile.blood_type,
      allergies: profile.allergies || [],
      chronic_conditions: profile.chronic_conditions || [],
      emergency_contact_name: profile.emergency_contact_name,
      emergency_contact_phone: profile.emergency_contact_phone,
      medications: activeMeds.map((m) => ({ name: m.name, dose: m.dose, frequency: m.frequency })),
      generated_at: new Date().toISOString(),
      app: 'Health OS',
    };
    return JSON.stringify(data);
  };

  // ── Share QR ───────────────────────────────────────────────────────────────
  const handleShare = async () => {
    try {
      setIsSharing(true);
      if (qrRef.current) {
        qrRef.current.toDataURL(async (dataURL: string) => {
          try {
            const sharingAvailable = await Sharing.isAvailableAsync();
            if (sharingAvailable) {
              // In a real implementation you'd convert dataURL to a temp file
              // and share it. For now we fall back to text share.
            }
            // Fallback: share the raw JSON data
            await RNShare.share({
              title: `QR de Emergencia - ${profile?.full_name}`,
              message: `Información de emergencia de ${profile?.full_name}:\n\nGrupo sanguíneo: ${profile?.blood_type}\nAlergias: ${profile?.allergies?.join(', ') || 'Ninguna'}\nMedicamentos: ${activeMeds.map((m) => m.name).join(', ') || 'Ninguno'}\nContacto de emergencia: ${profile?.emergency_contact_name || '-'} ${profile?.emergency_contact_phone || ''}`,
            });
          } catch { /* cancelled */ } finally {
            setIsSharing(false);
          }
        });
      } else {
        await RNShare.share({
          title: `QR de Emergencia - ${profile?.full_name}`,
          message: `Información de emergencia de ${profile?.full_name}:\n\nGrupo sanguíneo: ${profile?.blood_type}\nAlergias: ${profile?.allergies?.join(', ') || 'Ninguna'}`,
        });
        setIsSharing(false);
      }
    } catch {
      setIsSharing(false);
      Alert.alert('Error', 'No se pudo compartir el QR.');
    }
  };

  const getAge = (dob?: string) => {
    if (!dob) return null;
    return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.error} />
        </View>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centered}>
          <Ionicons name="person-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.noProfileText}>Perfil no encontrado</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const qrData = buildQRData();
  const age = getAge(profile.date_of_birth);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>QR de Emergencia</Text>
        <TouchableOpacity onPress={handleShare} style={styles.shareButton} disabled={isSharing}>
          {isSharing ? (
            <ActivityIndicator size="small" color={Colors.error} />
          ) : (
            <Ionicons name="share-outline" size={22} color={Colors.error} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ── Emergency top banner ─────────────────────────────────────── */}
        <LinearGradient colors={['#FF6B6B', '#FF4444']} style={styles.emergencyBanner}>
          <Ionicons name="warning" size={16} color="#FFF" />
          <Text style={styles.emergencyBannerText}>INFORMACIÓN MÉDICA DE EMERGENCIA</Text>
          <Ionicons name="warning" size={16} color="#FFF" />
        </LinearGradient>

        {/* ── QR Code block ────────────────────────────────────────────── */}
        <View style={styles.qrBlock}>
          <Text style={styles.profileQRName}>{profile.full_name}</Text>
          {age && <Text style={styles.profileQRAge}>{age} años</Text>}

          <View style={styles.qrContainer}>
            <QRCode
              value={qrData || '{"app":"Health OS"}'}
              size={220}
              color={Colors.primary}
              backgroundColor="#FFFFFF"
              getRef={(ref) => { qrRef.current = ref; }}
              logo={undefined}
              logoBorderRadius={0}
              quietZone={12}
            />
          </View>

          <View style={styles.accessibilityNote}>
            <Ionicons name="lock-open-outline" size={14} color={Colors.textSecondary} />
            <Text style={styles.accessibilityText}>Accesible con pantalla bloqueada</Text>
          </View>

          <TouchableOpacity
            style={styles.shareQRButton}
            onPress={handleShare}
            activeOpacity={0.85}
          >
            <LinearGradient colors={['#FF6B6B', '#FF4444']} style={styles.shareQRGradient}>
              <Ionicons name="share-outline" size={18} color="#FFF" />
              <Text style={styles.shareQRText}>Compartir QR</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* ── Medical info card ─────────────────────────────────────────── */}
        <View style={styles.medCard}>
          {/* Blood type */}
          <View style={styles.bloodTypeRow}>
            <View style={styles.bloodTypeBadge}>
              <Text style={styles.bloodTypeBadgeLabel}>🩸</Text>
              <Text style={styles.bloodTypeBadgeValue}>{profile.blood_type}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.medCardLabel}>Grupo sanguíneo</Text>
              <Text style={styles.medCardValue}>{profile.blood_type}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Allergies */}
          <SectionCard title="Alergias" icon="warning" iconColor={Colors.allergy}>
            {profile.allergies && profile.allergies.length > 0 ? (
              <View style={styles.chipsGrid}>
                {profile.allergies.map((a) => (
                  <InfoChip key={a} label={a} color={Colors.allergy} bg={Colors.warningLight} />
                ))}
              </View>
            ) : (
              <Text style={styles.noneText}>Ninguna registrada</Text>
            )}
          </SectionCard>

          <View style={styles.divider} />

          {/* Chronic conditions */}
          <SectionCard title="Condiciones crónicas" icon="heart" iconColor={Colors.error}>
            {profile.chronic_conditions && profile.chronic_conditions.length > 0 ? (
              <View style={styles.chipsGrid}>
                {profile.chronic_conditions.map((c) => (
                  <InfoChip key={c} label={c} color={Colors.error} bg={Colors.errorLight} />
                ))}
              </View>
            ) : (
              <Text style={styles.noneText}>Ninguna registrada</Text>
            )}
          </SectionCard>

          <View style={styles.divider} />

          {/* Active medications */}
          <SectionCard title="Medicamentos activos" icon="medical" iconColor={Colors.medication}>
            {activeMeds.length > 0 ? (
              <View style={styles.medsList}>
                {activeMeds.map((m) => (
                  <View key={m.id} style={styles.medRow}>
                    <View style={styles.medDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.medName}>{m.name}</Text>
                      {(m.dose || m.frequency) && (
                        <Text style={styles.medDetail}>
                          {[m.dose, m.frequency].filter(Boolean).join(' · ')}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.noneText}>Ninguno activo</Text>
            )}
          </SectionCard>

          {/* Emergency contact */}
          {(profile.emergency_contact_name || profile.emergency_contact_phone) && (
            <>
              <View style={styles.divider} />
              <SectionCard title="Contacto de emergencia" icon="call" iconColor={Colors.success}>
                <View style={styles.contactRow}>
                  <View style={styles.contactAvatar}>
                    <Ionicons name="person" size={20} color={Colors.success} />
                  </View>
                  <View style={{ flex: 1 }}>
                    {profile.emergency_contact_name && (
                      <Text style={styles.contactName}>{profile.emergency_contact_name}</Text>
                    )}
                    {profile.emergency_contact_phone && (
                      <Text style={styles.contactPhone}>{profile.emergency_contact_phone}</Text>
                    )}
                  </View>
                  {profile.emergency_contact_phone && (
                    <View style={styles.callBadge}>
                      <Ionicons name="call" size={14} color={Colors.success} />
                    </View>
                  )}
                </View>
              </SectionCard>
            </>
          )}
        </View>

        {/* ── Legal disclaimer ──────────────────────────────────────────── */}
        <View style={styles.disclaimer}>
          <Ionicons name="information-circle-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.disclaimerText}>
            Esta información es de carácter orientativo para el personal de emergencias.
            No sustituye la evaluación médica profesional. Generado con Health OS.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },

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
  shareButton: { padding: Spacing.xs },

  // Scroll
  scrollContent: {
    paddingBottom: Spacing.xxxl,
  },

  // Emergency banner
  emergencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  emergencyBannerText: {
    color: '#FFF',
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.heavy,
    letterSpacing: 1,
  },

  // QR block
  qrBlock: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: Spacing.sm,
  },
  profileQRName: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    textAlign: 'center',
  },
  profileQRAge: {
    fontSize: Typography.sizes.md,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  qrContainer: {
    padding: Spacing.lg,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    borderWidth: 2,
    borderColor: Colors.error + '30',
    ...Shadows.md,
  },
  accessibilityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceSecondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    marginTop: Spacing.sm,
  },
  accessibilityText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  shareQRButton: {
    borderRadius: Radius.full,
    overflow: 'hidden',
    marginTop: Spacing.sm,
    width: '100%',
  },
  shareQRGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: Radius.full,
  },
  shareQRText: {
    color: '#FFF',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },

  // Medical info card
  medCard: {
    backgroundColor: Colors.surface,
    margin: Spacing.md,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    overflow: 'hidden',
    ...Shadows.sm,
  },

  // Blood type row
  bloodTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  bloodTypeBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.errorLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.error + '30',
  },
  bloodTypeBadgeLabel: {
    fontSize: 18,
    lineHeight: 22,
  },
  bloodTypeBadgeValue: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.heavy,
    color: Colors.error,
  },
  medCardLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    marginBottom: 2,
  },
  medCardValue: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.error,
  },

  // Divider
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginHorizontal: Spacing.lg,
  },

  // Section card
  sectionCard: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },

  // Info chips
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  infoChipText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },

  // None text
  noneText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textTertiary,
    fontStyle: 'italic',
  },

  // Medications list
  medsList: { gap: 10 },
  medRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  medDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.medication,
    marginTop: 6,
  },
  medName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  medDetail: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // Emergency contact
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  contactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  contactPhone: {
    fontSize: Typography.sizes.sm,
    color: Colors.success,
    fontWeight: Typography.weights.medium,
    marginTop: 2,
  },
  callBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.success + '30',
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.surfaceSecondary,
    borderRadius: Radius.md,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    lineHeight: 18,
  },

  // Fallback
  noProfileText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.textSecondary,
  },
  backButton: {
    backgroundColor: Colors.accent,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  backButtonText: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
  },
});
