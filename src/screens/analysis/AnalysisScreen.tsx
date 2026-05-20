import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Alert,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { extractLabResultsFromText } from '../../services/claude';
import { LabResult, LabIndicator, FamilyProfile } from '../../types';

type TabKey = 'resultados' | 'indicadores';

// ─── Status helpers ───────────────────────────────────────────────────────────
const STATUS_COLOR: Record<string, string> = {
  normal: Colors.success,
  low: Colors.info,
  high: Colors.warning,
  critical: Colors.error,
};

const STATUS_BG: Record<string, string> = {
  normal: Colors.successLight,
  low: Colors.infoLight,
  high: Colors.warningLight,
  critical: Colors.errorLight,
};

const STATUS_LABEL: Record<string, string> = {
  normal: 'Normal',
  low: 'Bajo',
  high: 'Alto',
  critical: 'Crítico',
};

const TREND_ICON: Record<string, string> = {
  up: 'trending-up',
  down: 'trending-down',
  stable: 'remove',
};

// ─── Out-of-range badge ───────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: STATUS_BG[status] || Colors.surfaceSecondary }]}>
      <Text style={[styles.badgeText, { color: STATUS_COLOR[status] || Colors.textSecondary }]}>
        {STATUS_LABEL[status] || status}
      </Text>
    </View>
  );
}

// ─── Lab Result Card ──────────────────────────────────────────────────────────
function LabResultCard({ result, onPress }: { result: LabResult; onPress: () => void }) {
  const outOfRange = (result.indicators || []).filter((i) => i.status !== 'normal');
  const formattedDate = new Date(result.date).toLocaleDateString('es-AR', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <TouchableOpacity style={styles.resultCard} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.resultCardHeader}>
        <View style={styles.resultIconContainer}>
          <Ionicons name="flask" size={20} color={Colors.info} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.resultTestName} numberOfLines={1}>{result.test_name}</Text>
          <Text style={styles.resultMeta}>
            {formattedDate}{result.lab_name ? ` · ${result.lab_name}` : ''}
          </Text>
        </View>
        <View style={styles.resultCount}>
          <Text style={styles.resultCountText}>{(result.indicators || []).length}</Text>
          <Text style={styles.resultCountLabel}>indicadores</Text>
        </View>
      </View>

      {outOfRange.length > 0 && (
        <View style={styles.outOfRangeRow}>
          <Ionicons name="warning" size={12} color={Colors.warning} />
          <Text style={styles.outOfRangeLabel}>{outOfRange.length} fuera de rango:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {outOfRange.map((ind) => (
                <View
                  key={ind.id || ind.name}
                  style={[styles.outOfRangeChip, { backgroundColor: STATUS_BG[ind.status] }]}
                >
                  <Text style={[styles.outOfRangeChipText, { color: STATUS_COLOR[ind.status] }]}>
                    {ind.name}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} style={styles.resultChevron} />
    </TouchableOpacity>
  );
}

// ─── Indicator Row (for the Indicadores tab) ──────────────────────────────────
function IndicatorGroupRow({ name, entries }: { name: string; entries: (LabIndicator & { date: string })[] }) {
  const latest = entries[0];
  const prev = entries[1];
  let trend: 'up' | 'down' | 'stable' = 'stable';
  if (prev) {
    if (latest.value > prev.value) trend = 'up';
    else if (latest.value < prev.value) trend = 'down';
  }

  return (
    <View style={styles.indicatorRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.indicatorName}>{name}</Text>
        <Text style={styles.indicatorDate}>
          {new Date(latest.date).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })}
        </Text>
      </View>
      <View style={styles.indicatorRight}>
        <StatusBadge status={latest.status} />
        <Text style={styles.indicatorValue}>
          {latest.value} {latest.unit}
        </Text>
        <Ionicons
          name={TREND_ICON[trend] as any}
          size={16}
          color={trend === 'up' ? Colors.error : trend === 'down' ? Colors.info : Colors.textTertiary}
        />
      </View>
    </View>
  );
}

// ─── Upload Processing Modal ───────────────────────────────────────────────────
function ProcessingModal({ visible, stage }: { visible: boolean; stage: string }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.processingOverlay}>
        <View style={styles.processingCard}>
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={styles.processingTitle}>Procesando análisis</Text>
          <Text style={styles.processingStage}>{stage}</Text>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function AnalysisScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { profiles, fetchProfiles } = useProfileStore();

  const [activeTab, setActiveTab] = useState<TabKey>('resultados');
  const [selectedProfile, setSelectedProfile] = useState<FamilyProfile | null>(null);
  const [labResults, setLabResults] = useState<LabResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStage, setProcessingStage] = useState('');

  // Indicadores tab: flat list of {name, entries[]}
  const [indicatorGroups, setIndicatorGroups] = useState<{ name: string; entries: (LabIndicator & { date: string })[] }[]>([]);

  useEffect(() => {
    if (user?.id) fetchProfiles(user.id);
  }, [user?.id]);

  useEffect(() => {
    if (profiles.length > 0 && !selectedProfile) setSelectedProfile(profiles[0]);
  }, [profiles]);

  useEffect(() => {
    if (selectedProfile) loadLabResults();
  }, [selectedProfile]);

  // ── Data loading ──────────────────────────────────────────────────────────
  const loadLabResults = async () => {
    if (!selectedProfile) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('lab_results')
        .select('*, indicators:lab_indicators(*)')
        .eq('profile_id', selectedProfile.id)
        .order('date', { ascending: false });

      if (error) throw error;
      const results = (data || []) as LabResult[];
      setLabResults(results);
      buildIndicatorGroups(results);
    } catch (err) {
      console.error('loadLabResults error', err);
    } finally {
      setIsLoading(false);
    }
  };

  const buildIndicatorGroups = (results: LabResult[]) => {
    const map: Record<string, (LabIndicator & { date: string })[]> = {};
    results.forEach((r) => {
      (r.indicators || []).forEach((ind) => {
        if (!map[ind.name]) map[ind.name] = [];
        map[ind.name].push({ ...ind, date: r.date });
      });
    });
    // Sort each group by date descending
    const groups = Object.entries(map)
      .map(([name, entries]) => ({
        name,
        entries: entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    setIndicatorGroups(groups);
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadLabResults();
    setIsRefreshing(false);
  };

  // ── Upload handlers ───────────────────────────────────────────────────────
  const handleUpload = () => {
    Alert.alert('Subir análisis', 'Elegí el tipo de archivo', [
      { text: 'Cámara / Galería', onPress: pickImage },
      { text: 'Documento PDF', onPress: pickDocument },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para subir imágenes.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      await processUpload(result.assets[0].uri, 'image');
    }
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (result.canceled === false && result.assets?.[0]) {
      await processUpload(result.assets[0].uri, 'pdf');
    }
  };

  const processUpload = async (uri: string, type: 'image' | 'pdf') => {
    if (!selectedProfile || !user?.id) return;
    setIsProcessing(true);

    try {
      // 1. Upload file to Supabase Storage
      setProcessingStage('Subiendo archivo...');
      const fileName = `${selectedProfile.id}/${Date.now()}.${type === 'pdf' ? 'pdf' : 'jpg'}`;
      const fileContent = await fetch(uri).then((r) => r.blob());

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('lab_attachments')
        .upload(fileName, fileContent, { contentType: type === 'pdf' ? 'application/pdf' : 'image/jpeg' });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('lab_attachments').getPublicUrl(fileName);

      // 2. Extract text from image using Claude vision (for now we pass a placeholder prompt)
      setProcessingStage('Extrayendo indicadores con IA...');
      // In production this would use OCR or Claude vision; here we send the URL as the "text" context
      const extractionText = `Analyze the lab result image at this URL and extract all indicators: ${publicUrl}`;
      const extracted = await extractLabResultsFromText(extractionText);

      // 3. Save lab_result
      setProcessingStage('Guardando resultados...');
      const { data: labData, error: labError } = await supabase
        .from('lab_results')
        .insert({
          profile_id: selectedProfile.id,
          user_id: user.id,
          test_name: extracted.test_name || 'Análisis de laboratorio',
          date: extracted.date || new Date().toISOString().split('T')[0],
          lab_name: extracted.lab_name,
          attachment_url: publicUrl,
        })
        .select()
        .single();

      if (labError) throw labError;

      // 4. Save lab_indicators
      if (extracted.indicators?.length > 0) {
        const indicators = extracted.indicators.map((ind) => ({
          lab_result_id: labData.id,
          name: ind.name,
          value: ind.value,
          unit: ind.unit,
          reference_min: ind.reference_min,
          reference_max: ind.reference_max,
          status: ind.status,
        }));
        await supabase.from('lab_indicators').insert(indicators);
      }

      setIsProcessing(false);
      Alert.alert('Listo', `Se extrajeron ${extracted.indicators?.length || 0} indicadores correctamente.`);
      await loadLabResults();
    } catch (err) {
      setIsProcessing(false);
      console.error('processUpload error', err);
      Alert.alert('Error', 'No se pudo procesar el análisis. Intentá de nuevo.');
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Análisis</Text>
        <TouchableOpacity style={styles.uploadButton} onPress={handleUpload}>
          <LinearGradient colors={['#3B82F6', '#6366F1']} style={styles.uploadButtonGradient}>
            <Ionicons name="add" size={20} color="#FFF" />
            <Text style={styles.uploadButtonText}>Subir</Text>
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
              <View style={[styles.profileAvatar, { backgroundColor: selectedProfile?.id === p.id ? Colors.info : Colors.surfaceSecondary }]}>
                <Text style={[styles.profileAvatarText, { color: selectedProfile?.id === p.id ? '#FFF' : Colors.textSecondary }]}>
                  {p.full_name.charAt(0)}
                </Text>
              </View>
              <Text style={[styles.profileChipName, selectedProfile?.id === p.id && { color: Colors.info }]}>
                {p.nickname || p.full_name.split(' ')[0]}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Tab bar */}
      <View style={styles.tabBar}>
        {(['resultados', 'indicadores'] as TabKey[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'resultados' ? 'Resultados' : 'Indicadores'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.info} />
        </View>
      ) : activeTab === 'resultados' ? (
        <FlatList
          data={labResults}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <LabResultCard
              result={item}
              onPress={() => router.push(`/analysis/${item.id}` as any)}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.info} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons name="flask-outline" size={48} color={Colors.textTertiary} />
              </View>
              <Text style={styles.emptyTitle}>Sin análisis cargados</Text>
              <Text style={styles.emptySubtitle}>
                Subí un análisis de laboratorio y la IA extraerá automáticamente los indicadores
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={handleUpload}>
                <Text style={styles.emptyButtonText}>Subir primer análisis</Text>
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        <FlatList
          data={indicatorGroups}
          keyExtractor={(item) => item.name}
          renderItem={({ item }) => <IndicatorGroupRow name={item.name} entries={item.entries} />}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={Colors.info} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="bar-chart-outline" size={48} color={Colors.textTertiary} />
              <Text style={styles.emptyTitle}>Sin indicadores</Text>
              <Text style={styles.emptySubtitle}>Los indicadores aparecerán aquí cuando subas análisis</Text>
            </View>
          }
        />
      )}

      <ProcessingModal visible={isProcessing} stage={processingStage} />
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
  uploadButton: { borderRadius: Radius.full, overflow: 'hidden' },
  uploadButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  uploadButtonText: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.sm,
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
  profileChipActive: { borderColor: Colors.info, backgroundColor: '#EFF6FF' },
  profileAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.bold },
  profileChipName: { fontSize: Typography.sizes.xs, fontWeight: Typography.weights.medium, color: Colors.textSecondary },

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
  tabActive: { borderBottomColor: Colors.info },
  tabText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  tabTextActive: { color: Colors.info, fontWeight: Typography.weights.semibold },

  // List
  listContent: { padding: Spacing.md, gap: Spacing.sm, paddingBottom: Spacing.xxxl },

  // Result card
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.sm,
    position: 'relative',
  },
  resultCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  resultIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.infoLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTestName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
    flex: 1,
    paddingRight: Spacing.xl,
  },
  resultMeta: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  resultCount: { alignItems: 'center' },
  resultCountText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.info,
  },
  resultCountLabel: {
    fontSize: 10,
    color: Colors.textTertiary,
  },
  outOfRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  outOfRangeLabel: {
    fontSize: Typography.sizes.xs,
    color: Colors.warning,
    fontWeight: Typography.weights.medium,
  },
  outOfRangeChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  outOfRangeChipText: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
  },
  resultChevron: {
    position: 'absolute',
    right: Spacing.md,
    top: Spacing.md + 12,
  },

  // Badge
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: Typography.weights.semibold,
  },

  // Indicator row
  indicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.sm,
  },
  indicatorName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  indicatorDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  indicatorRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  indicatorValue: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },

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
    backgroundColor: Colors.info,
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

  // Processing modal
  processingOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    width: 280,
    ...Shadows.lg,
  },
  processingTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  processingStage: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});
