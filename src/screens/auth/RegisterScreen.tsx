import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography, Radius } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp, isLoading } = useAuthStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Error', 'Por favor completá todos los campos.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Error', 'La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }
    try {
      await signUp(email.trim().toLowerCase(), password, fullName.trim());
      router.replace('/(tabs)');
    } catch (error: any) {
      Alert.alert('Error al registrarse', error.message || 'No se pudo crear la cuenta.');
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#0F0F1E', '#1C1C2E']} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>

            <View style={styles.header}>
              <Text style={styles.title}>Crear cuenta</Text>
              <Text style={styles.subtitle}>Empezá a organizar la salud de tu familia hoy</Text>
            </View>

            <View style={styles.card}>
              <View style={styles.form}>
                {[
                  {
                    label: 'Nombre completo',
                    icon: 'person-outline',
                    value: fullName,
                    onChange: setFullName,
                    placeholder: 'Juan García',
                    autoCapitalize: 'words' as const,
                    keyboardType: 'default' as const,
                  },
                  {
                    label: 'Email',
                    icon: 'mail-outline',
                    value: email,
                    onChange: setEmail,
                    placeholder: 'tu@email.com',
                    autoCapitalize: 'none' as const,
                    keyboardType: 'email-address' as const,
                  },
                ].map((field) => (
                  <View key={field.label} style={styles.inputGroup}>
                    <Text style={styles.label}>{field.label}</Text>
                    <View style={styles.inputContainer}>
                      <Ionicons name={field.icon as any} size={20} color={Colors.textSecondary} style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        value={field.value}
                        onChangeText={field.onChange}
                        placeholder={field.placeholder}
                        placeholderTextColor={Colors.textTertiary}
                        autoCapitalize={field.autoCapitalize}
                        keyboardType={field.keyboardType}
                      />
                    </View>
                  </View>
                ))}

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Contraseña</Text>
                  <View style={styles.inputContainer}>
                    <Ionicons name="lock-closed-outline" size={20} color={Colors.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, styles.inputFlex]}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Mínimo 8 caracteres"
                      placeholderTextColor={Colors.textTertiary}
                      secureTextEntry={!showPassword}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
                      <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Confirmar contraseña</Text>
                  <View style={[
                    styles.inputContainer,
                    confirmPassword && password !== confirmPassword && styles.inputError,
                  ]}>
                    <Ionicons name="lock-closed-outline" size={20} color={Colors.textSecondary} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Repetí tu contraseña"
                      placeholderTextColor={Colors.textTertiary}
                      secureTextEntry={!showPassword}
                    />
                    {confirmPassword && password === confirmPassword && (
                      <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.registerButton, isLoading && styles.buttonDisabled]}
                  onPress={handleRegister}
                  disabled={isLoading}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#6C63FF', '#8B7FFF']}
                    style={styles.registerGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    <Text style={styles.registerText}>
                      {isLoading ? 'Creando cuenta...' : 'Crear cuenta gratuita'}
                    </Text>
                    {!isLoading && <Ionicons name="arrow-forward" size={20} color="#FFF" />}
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              <Text style={styles.terms}>
                Al registrarte aceptás los{' '}
                <Text style={styles.termsLink}>Términos de uso</Text>
                {' '}y la{' '}
                <Text style={styles.termsLink}>Política de privacidad</Text>
              </Text>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>¿Ya tenés cuenta? </Text>
              <TouchableOpacity onPress={() => router.back()}>
                <Text style={styles.footerLink}>Iniciá sesión</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.lg,
    paddingVertical: Spacing.xl,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  header: { marginBottom: Spacing.xl },
  title: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.heavy,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: Typography.sizes.md,
    color: 'rgba(255,255,255,0.5)',
    lineHeight: Typography.sizes.md * 1.6,
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 24,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: Spacing.lg,
  },
  form: { gap: Spacing.md },
  inputGroup: { gap: 8 },
  label: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: 'rgba(255,255,255,0.7)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: Spacing.md,
    height: 52,
  },
  inputError: {
    borderColor: Colors.error + '60',
  },
  inputIcon: { marginRight: Spacing.sm },
  input: {
    flex: 1,
    fontSize: Typography.sizes.md,
    color: '#FFFFFF',
  },
  inputFlex: { flex: 1 },
  eyeButton: { padding: 4 },
  registerButton: {
    borderRadius: Radius.md,
    overflow: 'hidden',
    marginTop: Spacing.sm,
  },
  buttonDisabled: { opacity: 0.7 },
  registerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 16,
  },
  registerText: {
    color: '#FFFFFF',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },
  terms: {
    fontSize: Typography.sizes.xs,
    color: 'rgba(255,255,255,0.35)',
    textAlign: 'center',
    marginTop: Spacing.md,
    lineHeight: 18,
  },
  termsLink: {
    color: Colors.accent,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: {
    fontSize: Typography.sizes.sm,
    color: 'rgba(255,255,255,0.5)',
  },
  footerLink: {
    fontSize: Typography.sizes.sm,
    color: Colors.accent,
    fontWeight: Typography.weights.semibold,
  },
});
