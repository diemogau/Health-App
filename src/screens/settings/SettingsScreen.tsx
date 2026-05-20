import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography, Radius, Shadows } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';

interface SettingItemProps {
  icon: string;
  iconColor: string;
  label: string;
  subtitle?: string;
  onPress?: () => void;
  rightContent?: React.ReactNode;
  danger?: boolean;
}

function SettingItem({ icon, iconColor, label, subtitle, onPress, rightContent, danger }: SettingItemProps) {
  return (
    <TouchableOpacity
      style={styles.settingItem}
      onPress={onPress}
      disabled={!onPress && !rightContent}
      activeOpacity={0.7}
    >
      <View style={[styles.settingIcon, { backgroundColor: iconColor + '15' }]}>
        <Ionicons name={icon as any} size={20} color={iconColor} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingLabel, danger && styles.settingLabelDanger]}>{label}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      {rightContent || (onPress && (
        <Ionicons name="chevron-forward" size={16} color={Colors.textTertiary} />
      ))}
    </TouchableOpacity>
  );
}

function SettingSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>
        {children}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuthStore();
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [biometricEnabled, setBiometricEnabled] = React.useState(false);

  const handleSignOut = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que querés cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            await signOut();
            router.replace('/auth/login');
          },
        },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta',
      'Esta acción eliminará permanentemente tu cuenta y todos los datos de salud de tu familia. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar cuenta',
          style: 'destructive',
          onPress: () => {
            Alert.alert('Contactá soporte', 'Por favor contactá a soporte@healthos.app para eliminar tu cuenta y datos.');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Configuración</Text>

        {/* Profile Card */}
        <TouchableOpacity style={styles.profileCard} activeOpacity={0.85}>
          <LinearGradient colors={['#1C1C2E', '#2D2D44']} style={styles.profileGradient}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>
                {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>{user?.full_name || 'Usuario'}</Text>
              <Text style={styles.profileEmail}>{user?.email}</Text>
            </View>
            <View style={styles.profileBadge}>
              <Text style={styles.profileBadgeText}>Free</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <SettingSection title="Cuenta">
          <SettingItem
            icon="person-circle-outline"
            iconColor={Colors.accent}
            label="Editar perfil"
            subtitle="Nombre, foto de perfil"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="lock-closed-outline"
            iconColor={Colors.accent}
            label="Cambiar contraseña"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="mail-outline"
            iconColor={Colors.accent}
            label="Email"
            subtitle={user?.email}
          />
        </SettingSection>

        <SettingSection title="Notificaciones">
          <SettingItem
            icon="notifications-outline"
            iconColor={Colors.teal}
            label="Notificaciones push"
            subtitle="Recordatorios de medicamentos y vacunas"
            rightContent={
              <Switch
                value={notificationsEnabled}
                onValueChange={setNotificationsEnabled}
                trackColor={{ false: Colors.border, true: Colors.accent }}
                thumbColor="#FFF"
              />
            }
          />
          <View style={styles.divider} />
          <SettingItem
            icon="alarm-outline"
            iconColor={Colors.teal}
            label="Recordatorios"
            subtitle="Configurar alertas personalizadas"
            onPress={() => {}}
          />
        </SettingSection>

        <SettingSection title="Privacidad y seguridad">
          <SettingItem
            icon="finger-print-outline"
            iconColor="#F59E0B"
            label="Acceso biométrico"
            subtitle="Face ID / Touch ID"
            rightContent={
              <Switch
                value={biometricEnabled}
                onValueChange={setBiometricEnabled}
                trackColor={{ false: Colors.border, true: Colors.accent }}
                thumbColor="#FFF"
              />
            }
          />
          <View style={styles.divider} />
          <SettingItem
            icon="shield-checkmark-outline"
            iconColor="#F59E0B"
            label="Política de privacidad"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="document-text-outline"
            iconColor="#F59E0B"
            label="Términos de uso"
            onPress={() => {}}
          />
        </SettingSection>

        <SettingSection title="Datos">
          <SettingItem
            icon="cloud-download-outline"
            iconColor="#3B82F6"
            label="Exportar mis datos"
            subtitle="Descargá un PDF con toda tu información"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="cloud-upload-outline"
            iconColor="#3B82F6"
            label="Importar datos"
            subtitle="Importar desde otra app de salud"
            onPress={() => {}}
          />
        </SettingSection>

        <SettingSection title="Soporte">
          <SettingItem
            icon="help-circle-outline"
            iconColor="#64748B"
            label="Centro de ayuda"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="chatbubble-outline"
            iconColor="#64748B"
            label="Contactar soporte"
            onPress={() => {}}
          />
          <View style={styles.divider} />
          <SettingItem
            icon="star-outline"
            iconColor="#64748B"
            label="Calificar la app"
            onPress={() => {}}
          />
        </SettingSection>

        <SettingSection title="Sesión">
          <SettingItem
            icon="log-out-outline"
            iconColor={Colors.error}
            label="Cerrar sesión"
            onPress={handleSignOut}
            danger
          />
          <View style={styles.divider} />
          <SettingItem
            icon="trash-outline"
            iconColor={Colors.error}
            label="Eliminar cuenta"
            subtitle="Elimina todos tus datos permanentemente"
            onPress={handleDeleteAccount}
            danger
          />
        </SettingSection>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Health OS v1.0.0</Text>
          <Text style={styles.footerSubtext}>
            Tus datos de salud son privados y están encriptados
          </Text>
          <View style={styles.footerBadge}>
            <Ionicons name="shield-checkmark" size={12} color={Colors.success} />
            <Text style={styles.footerBadgeText}>HIPAA-ready · Datos encriptados</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },
  title: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.heavy,
    color: Colors.text,
    marginBottom: Spacing.lg,
  },

  profileCard: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
    marginBottom: Spacing.xl,
    ...Shadows.md,
  },
  profileGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.bold,
    color: '#FFF',
  },
  profileInfo: { flex: 1 },
  profileName: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: '#FFF',
    marginBottom: 2,
  },
  profileEmail: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255,255,255,0.5)',
  },
  profileBadge: {
    backgroundColor: Colors.teal + '30',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.teal + '50',
  },
  profileBadgeText: {
    fontSize: Typography.sizes.xs,
    color: Colors.teal,
    fontWeight: Typography.weights.semibold,
  },

  section: { marginBottom: Spacing.xl },
  sectionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semibold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
    paddingHorizontal: 4,
  },
  sectionCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },

  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingContent: { flex: 1 },
  settingLabel: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
    color: Colors.text,
  },
  settingLabelDanger: { color: Colors.error },
  settingSubtitle: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    marginTop: 2,
    lineHeight: 16,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginLeft: 52 + Spacing.md * 2,
  },

  footer: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: Spacing.lg,
  },
  footerText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textTertiary,
  },
  footerSubtext: {
    fontSize: Typography.sizes.xs,
    color: Colors.textTertiary,
    textAlign: 'center',
  },
  footerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  footerBadgeText: {
    fontSize: Typography.sizes.xs,
    color: Colors.success,
    fontWeight: Typography.weights.medium,
  },
});
