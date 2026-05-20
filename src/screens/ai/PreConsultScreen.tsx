import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useProfileStore } from '../../store/useProfileStore';
import { supabase } from '../../lib/supabase';
import { generatePreConsultSummary, buildProfileContext } from '../../services/claude';

export default function PreConsultScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profiles } = useProfileStore();
  const [summary, setSummary] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const profile = profiles.find((p) => p.id === id);

  useEffect(() => {
    if (id && profile) generateSummary();
  }, [id, profile]);

  const generateSummary = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [eventsRes, medsRes, labsRes] = await Promise.all([
        supabase.from('medical_events').select('*').eq('profile_id', id).order('date', { ascending: false }).limit(10),
        supabase.from('medications').select('*').eq('profile_id', id),
        supabase.from('lab_results').select('*').eq('profile_id', id).order('date', { ascending: false }).limit(5),
      ]);

      const context = buildProfileContext(
        profile!,
        eventsRes.data || [],
        medsRes.data || [],
        labsRes.data || [],
      );

      const result = await generatePreConsultSummary(context);
      setSummary(result);
    } catch (err: any) {
      setError('No se pudo generar el resumen. Verificá tu conexión e intentá nuevamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleShare = async () => {
    if (!summary) return;
    try {
      await Share.share({
        title: `Pre consulta - ${profile?.full_name}`,
        message: `RESUMEN PRE CONSULTA\n${profile?.full_name}\n\n${summary}`,
      });
    } catch (e) {}
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* Header */}
        <LinearGradient colors={['#6C63FF', '#4C35D5']} style={styles.header}>
          <View style={styles.headerIcon}>
            <Ionicons name="document-text" size={32} color="#FFF" />
          </View>
          <Text style={styles.headerTitle}>Resumen Pre Consulta</Text>
          {profile && (
            <Text style={styles.headerSubtitle}>
              {profile.full_name} · Generado por AI
            </Text>
          )}
        </LinearGradient>

        {/* Disclaimer */}
        <View style={styles.disclaimer}>
          <Ionicons name="information-circle" size={16} color={Colors.info} />
          <Text style={styles.disclaimerText}>
            Este resumen fue generado por IA para facilitar tu consulta médica. No reemplaza el diagnóstico profesional.
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={Colors.accent} />
            <Text style={styles.loadingText}>Analizando historial médico...</Text>
            <Text style={styles.loadingSubtext}>La IA está revisando el historial, medicamentos y análisis</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={48} color={Colors.error} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={generateSummary}>
              <Text style={styles.retryText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryText}>{summary}</Text>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={styles.shareButton} onPress={handleShare} activeOpacity={0.85}>
                <LinearGradient colors={['#6C63FF', '#8B7FFF']} style={styles.shareGradient}>
                  <Ionicons name="share-outline" size={20} color="#FFF" />
                  <Text style={styles.shareText}>Compartir con el médico</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity style={styles.regenerateButton} onPress={generateSummary}>
                <Ionicons name="refresh" size={16} color={Colors.accent} />
                <Text style={styles.regenerateText}>Regenerar resumen</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.tips}>
              <Text style={styles.tipsTitle}>Consejos para tu consulta</Text>
              {[
                'Llevá este resumen impreso o en tu teléfono',
                'Mostrá tus análisis más recientes al médico',
                'Mencioná todos los medicamentos que tomás',
                'Hacé preguntas sobre las sugerencias del AI Copilot',
              ].map((tip, i) => (
                <View key={i} style={styles.tipItem}>
                  <View style={styles.tipDot} />
                  <Text style={styles.tipText}>{tip}</Text>
                </View>
              ))}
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
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  headerTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.heavy,
    color: '#FFF',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: Typography.sizes.sm,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
  },

  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.infoLight,
    margin: Spacing.lg,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.info + '30',
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.info,
    lineHeight: 18,
  },

  loadingContainer: {
    alignItems: 'center',
    padding: Spacing.xxxl,
    gap: Spacing.md,
  },
  loadingText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.semibold,
    color: Colors.text,
  },
  loadingSubtext: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  errorContainer: {
    alignItems: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  errorText: {
    fontSize: Typography.sizes.md,
    color: Colors.error,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: Colors.error,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  retryText: { color: '#FFF', fontWeight: Typography.weights.semibold },

  summaryCard: {
    margin: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  summaryText: {
    fontSize: Typography.sizes.sm,
    color: Colors.text,
    lineHeight: 22,
  },

  actions: {
    marginHorizontal: Spacing.lg,
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  shareButton: {
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  shareGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 16,
  },
  shareText: {
    color: '#FFF',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },
  regenerateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  regenerateText: {
    color: Colors.accent,
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semibold,
  },

  tips: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Colors.accentMuted,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.accent + '20',
  },
  tipsTitle: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.bold,
    color: Colors.accent,
    marginBottom: 4,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accent,
    marginTop: 6,
  },
  tipText: {
    flex: 1,
    fontSize: Typography.sizes.xs,
    color: Colors.text,
    lineHeight: 18,
  },
});
