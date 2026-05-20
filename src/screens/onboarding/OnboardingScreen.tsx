import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Dimensions, FlatList,
  TouchableOpacity, Animated, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, Typography, Radius } from '../../constants/theme';
import { useRouter } from 'expo-router';

const { width, height } = Dimensions.get('window');

const slides = [
  {
    id: '1',
    icon: 'heart-circle',
    iconColor: '#FF6B6B',
    title: 'La memoria médica\nde tu familia',
    subtitle: 'Centralizá toda la información de salud de tus hijos y seres queridos en un solo lugar.',
    gradient: ['#1C1C2E', '#2D1B4E'],
    accentColor: '#FF6B6B',
  },
  {
    id: '2',
    icon: 'analytics',
    iconColor: '#00D9A6',
    title: 'Análisis inteligente\nde resultados',
    subtitle: 'Subí tus análisis clínicos y la IA extrae, organiza y explica cada indicador automáticamente.',
    gradient: ['#0D2137', '#0A3D2E'],
    accentColor: '#00D9A6',
  },
  {
    id: '3',
    icon: 'chatbubble-ellipses',
    iconColor: '#6C63FF',
    title: 'Tu copiloto\nde salud con IA',
    subtitle: 'Preguntale al AI Copilot sobre síntomas, medicamentos o historial. Siempre contextualizado con tu familia.',
    gradient: ['#1A1035', '#0E0E2E'],
    accentColor: '#6C63FF',
  },
  {
    id: '4',
    icon: 'shield-checkmark',
    iconColor: '#F59E0B',
    title: 'Preparado para\nemergencias',
    subtitle: 'QR médico de emergencia con alergias, sangre y contactos. Accesible incluso con el teléfono bloqueado.',
    gradient: ['#1C1410', '#2D1A00'],
    accentColor: '#F59E0B',
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
      setCurrentIndex(currentIndex + 1);
    } else {
      router.replace('/auth/login');
    }
  };

  const handleSkip = () => {
    router.replace('/auth/login');
  };

  const renderSlide = ({ item }: { item: typeof slides[0] }) => (
    <LinearGradient colors={item.gradient as any} style={styles.slide}>
      <View style={styles.slideContent}>
        <View style={[styles.iconContainer, { backgroundColor: item.accentColor + '20' }]}>
          <Ionicons name={item.icon as any} size={80} color={item.accentColor} />
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.subtitle}>{item.subtitle}</Text>
        </View>
      </View>
    </LinearGradient>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <Animated.FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false }
        )}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(e.nativeEvent.contentOffset.x / width);
          setCurrentIndex(index);
        }}
      />

      <SafeAreaView edges={['bottom']} style={styles.footer}>
        <View style={styles.dots}>
          {slides.map((_, i) => {
            const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
            const dotWidth = scrollX.interpolate({
              inputRange, outputRange: [8, 24, 8], extrapolate: 'clamp',
            });
            const opacity = scrollX.interpolate({
              inputRange, outputRange: [0.4, 1, 0.4], extrapolate: 'clamp',
            });
            return (
              <Animated.View
                key={i}
                style={[styles.dot, { width: dotWidth, opacity }]}
              />
            );
          })}
        </View>

        <View style={styles.buttons}>
          <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
            <Text style={styles.skipText}>Omitir</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleNext} style={styles.nextButton} activeOpacity={0.8}>
            <LinearGradient
              colors={['#6C63FF', '#8B7FFF']}
              style={styles.nextGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.nextText}>
                {currentIndex === slides.length - 1 ? 'Comenzar' : 'Siguiente'}
              </Text>
              <Ionicons
                name={currentIndex === slides.length - 1 ? 'checkmark' : 'arrow-forward'}
                size={20}
                color="#FFF"
              />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1C1C2E',
  },
  slide: {
    width,
    flex: 1,
  },
  slideContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: 80,
    paddingBottom: 160,
  },
  iconContainer: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xxl,
  },
  textContainer: {
    alignItems: 'center',
  },
  title: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.heavy,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: Typography.sizes.xxxl * 1.25,
    marginBottom: Spacing.md,
  },
  subtitle: {
    fontSize: Typography.sizes.md,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    lineHeight: Typography.sizes.md * 1.7,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skipButton: {
    padding: Spacing.md,
  },
  skipText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.medium,
  },
  nextButton: {
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  nextGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 16,
  },
  nextText: {
    color: '#FFFFFF',
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.semibold,
  },
});
