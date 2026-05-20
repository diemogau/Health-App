import React, { useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { FamilyProfile, RelationType } from '../../types';

const RELATION_LABELS: Record<RelationType, string> = {
  self: 'Yo',
  child: 'Hijo/a',
  partner: 'Pareja',
  parent: 'Padre/Madre',
  sibling: 'Hermano/a',
  other: 'Familiar',
};

const RELATION_COLORS: Record<RelationType, string> = {
  self: '#6C63FF',
  child: '#00D9A6',
  partner: '#FF6B6B',
  parent: '#F59E0B',
  sibling: '#3B82F6',
  other: '#64748B',
};

function getAge(dob?: string): string | null {
  if (!dob) return null;
  const age = Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  return `${age} años`;
}

export default function ProfilesScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { profiles, fetchProfiles, deleteProfile } = useProfileStore();

  useEffect(() => {
    if (user?.id) fetchProfiles(user.id);
  }, [user?.id]);

  const handleDelete = (profile: FamilyProfile) => {
    Alert.alert(
      'Eliminar perfil',
      `¿Estás seguro de eliminar el perfil de ${profile.full_name}? Se perderá todo el historial médico.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => deleteProfile(profile.id),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Familia</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/profiles/create')}
        >
          <Ionicons name="add" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {profiles.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ionicons name="people" size={64} color={Colors.textTertiary} />
            </View>
            <Text style={styles.emptyTitle}>Sin perfiles familiares</Text>
            <Text style={styles.emptySubtitle}>
              Agregá a tu familia para centralizar su historial médico
            </Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => router.push('/profiles/create')}
            >
              <LinearGradient colors={['#6C63FF', '#8B7FFF']} style={styles.emptyButtonGradient}>
                <Ionicons name="person-add" size={20} color="#FFF" />
                <Text style={styles.emptyButtonText}>Agregar perfil</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.profilesList}>
            {profiles.map((profile) => {
              const relationColor = RELATION_COLORS[profile.relation_type];
              const age = getAge(profile.date_of_birth);
              return (
                <TouchableOpacity
                  key={profile.id}
                  style={styles.profileCard}
                  onPress={() => router.push(`/profiles/${profile.id}`)}
                  activeOpacity={0.85}
                >
                  <View style={styles.profileCardLeft}>
                    <View style={[styles.avatar, { backgroundColor: relationColor }]}>
                      <Text style={styles.avatarText}>
                        {profile.full_name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.profileInfo}>
                      <View style={styles.profileNameRow}>
                        <Text style={styles.profileName}>{profile.full_name}</Text>
                        <View style={[styles.relationBadge, { backgroundColor: relationColor + '20' }]}>
                          <Text style={[styles.relationText, { color: relationColor }]}>
                            {RELATION_LABELS[profile.relation_type]}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.profileMeta}>
                        {age && (
                          <Text style={styles.profileMetaText}>{age}</Text>
                        )}
                        {profile.blood_type && profile.blood_type !== 'Unknown' && (
                          <Text style={styles.profileMetaText}>🩸 {profile.blood_type}</Text>
                        )}
                        {profile.allergies?.length > 0 && (
                          <Text style={[styles.profileMetaText, { color: Colors.warning }]}>
                            ⚠️ {profile.allergies.length} alerg.
                          </Text>
                        )}
                      </View>
                      {profile.chronic_conditions?.length > 0 && (
                        <Text style={styles.conditionsText} numberOfLines={1}>
                          {profile.chronic_conditions.join(' · ')}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.profileCardRight}>
                    <TouchableOpacity
                      onPress={() => router.push(`/profiles/${profile.id}/edit`)}
                      style={styles.actionButton}
                    >
                      <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(profile)}
                      style={styles.actionButton}
                    >
                      <Ionicons name="trash-outline" size={16} color={Colors.error} />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.heavy,
    color: Colors.text,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingTop: 0,
    flexGrow: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
  },
  emptyIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: Typography.sizes.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  emptyButton: {
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  emptyButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  emptyButtonText: {
    color: '#FFF',
    fontWeight: Typography.weights.semibold,
    fontSize: Typography.sizes.md,
  },
  profilesList: { gap: Spacing.md },
  profileCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Shadows.md,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  profileCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: Spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: '#FFFFFF',
  },
  profileInfo: { flex: 1 },
  profileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  profileName: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: Colors.text,
  },
  relationBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  relationText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
  },
  profileMeta: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  profileMetaText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  conditionsText: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    fontStyle: 'italic',
  },
  profileCardRight: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
