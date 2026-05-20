import { create } from 'zustand';
import { FamilyProfile } from '../types';
import { supabase } from '../lib/supabase';

interface ProfileState {
  profiles: FamilyProfile[];
  activeProfile: FamilyProfile | null;
  isLoading: boolean;
  fetchProfiles: (userId: string) => Promise<void>;
  setActiveProfile: (profile: FamilyProfile) => void;
  createProfile: (profile: Omit<FamilyProfile, 'id' | 'created_at' | 'updated_at'>) => Promise<FamilyProfile>;
  updateProfile: (id: string, updates: Partial<FamilyProfile>) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
}

export const useProfileStore = create<ProfileState>((set, get) => ({
  profiles: [],
  activeProfile: null,
  isLoading: false,

  fetchProfiles: async (userId) => {
    set({ isLoading: true });
    try {
      const { data, error } = await supabase
        .from('family_profiles')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      set({ profiles: data || [] });
    } finally {
      set({ isLoading: false });
    }
  },

  setActiveProfile: (profile) => set({ activeProfile: profile }),

  createProfile: async (profileData) => {
    const { data, error } = await supabase
      .from('family_profiles')
      .insert(profileData)
      .select()
      .single();
    if (error) throw error;
    set((state) => ({ profiles: [...state.profiles, data] }));
    return data;
  },

  updateProfile: async (id, updates) => {
    const { data, error } = await supabase
      .from('family_profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    set((state) => ({
      profiles: state.profiles.map((p) => (p.id === id ? data : p)),
      activeProfile: state.activeProfile?.id === id ? data : state.activeProfile,
    }));
  },

  deleteProfile: async (id) => {
    const { error } = await supabase.from('family_profiles').delete().eq('id', id);
    if (error) throw error;
    set((state) => ({
      profiles: state.profiles.filter((p) => p.id !== id),
      activeProfile: state.activeProfile?.id === id ? null : state.activeProfile,
    }));
  },
}));
