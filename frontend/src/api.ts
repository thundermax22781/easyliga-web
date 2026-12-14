import { supabase } from './supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';

export interface Group {
  id: string;
  name: string;
  admin_id?: string;
  player_count: number;
  role: 'owner' | 'admin' | 'viewer' | 'member';
  storage_type: 'local' | 'cloud';
  group_type?: 'championship' | 'tournament';
  num_teams?: number;
  num_groups?: number;
  show_scorers?: boolean;
  show_assists?: boolean;
  use_bonus?: boolean;
  bonus_goals_threshold?: number;
  bonus_assists_threshold?: number;
  use_clean_sheet_bonus?: boolean;
  use_gk_bonus?: boolean;
  gk_bonus_threshold?: number;
  gk_bonus_excluded_roles?: string[];
  use_balance_bonus?: boolean;
  match_type?: number;

  points_win?: number;
  points_draw?: number;
  tie_breaker_1?: string;
  tie_breaker_2?: string;
  admin_token?: string;
  viewer_token?: string;
  updated_at?: string;
  linked_group_ids?: string[]; // IDs dei tornei collegati a questo campionato
  import_linked_data?: boolean; // Se importare goal/assist dai tornei collegati
  tournament_match_weight?: number; // Quanto vale una partita di torneo rispetto al campionato (es. 2)
  tournament_win_bonus?: number; // Punti bonus in classifica campionato per chi vince il torneo
  tournament_2nd_bonus?: number;
  tournament_3rd_bonus?: number;
  tournament_4th_bonus?: number;
  tournament_group_winner_bonus?: number;
  tournament_top_scorer_bonus?: number;
  tournament_top_assistant_bonus?: number;
  tournament_top_goalkeeper_bonus?: number;
  tournament_tie_breaker_1?: string;
  tournament_tie_breaker_2?: string;
  tournament_3rd_team_name?: string;
  tournament_4th_team_name?: string;
  radar_config?: Record<string, string[]>; // Configurazione metrica Radar Chart per ruolo
  show_spider_rating?: boolean; // Se mostrare il valore Spider (SPD) nelle schede
  show_hidden_players?: boolean; // Se mostrare i giocatori nascosti
  num_matches_to_generate?: number; // Quante partite/sfide generare in campionato (1, 2 o 3)
  use_spider_for_teams?: boolean; // Se bilanciare le squadre usando il Rating Spider (SPD) anziché Forza (FRZ)
  hidden_player_ids?: string[]; // IDs dei giocatori nascosti per sincronizzazione cloud tra dispositivi
  use_dynamic_form?: boolean; // Se abilitare l'evoluzione dinamica della Forza (+/- 0.5 in base al rendimento dal momento dell'attivazione)
  dynamic_form_enabled_at?: string; // Data di attivazione dello stato di forma dinamico (ISO string)
}

export interface Player {
  id: string;
  nickname: string;
  role: string;
  strength: number;
  age: number;
  date_of_birth?: string;
  name?: string;
  surname?: string;
  phone?: string;
  group_id: string;
  is_favorite?: boolean;
  is_hidden?: boolean;
  last_form_matches?: number;
  last_spider_score?: number;
  activation_spider_score?: number; // Rating Spider o riferimento al momento dell'attivazione dello stato di forma
  form_trend?: 'up' | 'down' | 'neutral';
  initial_strength?: number; // Forza base impostata manualmente dall'Admin al momento dell'attivazione
}

export interface Match {
  id: string;
  date: string;
  team_a_players: string[];
  team_b_players: string[];
  team_a_score: number;
  team_b_score: number;
  team_a_name: string;
  team_b_name: string;
  team_a_color: string;
  team_b_color: string;
  description?: string;
  goals?: Record<string, number>;
  assists?: Record<string, number>;
  team_a_own_goals?: number;
  team_b_own_goals?: number;
  group_id: string;
  location?: string;
  status?: 'scheduled' | 'played';
  match_phase?: 'group' | 'quarterfinal' | 'semifinal' | 'final' | 'third_place';
  tournament_group?: number;
  team_a_penalties?: number;
  team_b_penalties?: number;
  team_a_placeholder?: string;
  team_b_placeholder?: string;
  team_a_logo?: string;
  team_b_logo?: string;
  exclude_def_bonus?: boolean;
  knockout_index?: number; // Indice univoco per identificare gli incontri della fase finale
  player_overrides?: Record<string, { role?: string; strength?: number }>; // Ruoli/Forza personalizzati per questo match
}


export interface PlayerStats {
  player_id: string;
  nickname: string;
  role: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
  goals_done: number;
  goals_suffered: number;
  individual_goals: number;
  individual_assists: number;
  clean_sheets: number;
  incisivity: number;
  bonus_points: number;
  personal_bonus_count: number;
  defense_bonus_count: number;
  tournament_count: number; // Numero di tornei disputati
  tournament_bonus_points: number; // Punti bonus da posizioni tornei
  tournament_details?: { name: string, points: number, achievements: string[] }[]; // Dettagli per il palmarès
  career_divisor: number; // Partite Campionato + (Tornei * Peso)
  last_trend?: 'W' | 'L' | 'D';
  total_opponent_strength?: number;
  avg_opponent_strength?: number;
}

export const parseDateString = (dateStr?: string): Date => {
  if (!dateStr) return new Date();
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
      return new Date(year, month, day, 12, 0, 0);
    }
  }
  return new Date(dateStr);
};

export const formatDateToYYYYMMDD = (d: Date): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDateIT = (dateStr?: string): string => {
  if (!dateStr) return '';
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const day = parts[2].padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    const year = parts[0];
    return `${day}/${month}/${year}`;
  }
  return dateStr;
};

export const calculateAge = (dob: string) => {
  if (!dob) return 0;
  const birthDate = parseDateString(dob);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
};

// --- LICENZE E PREMIUM ---

export const checkPremiumStatus = async (): Promise<boolean> => {
  try {
    // 1. Controllo istantaneo cache locale (Orologio Svizzero)
    const cached = await AsyncStorage.getItem('is_premium_user');
    if (cached === 'true') return true;

    // 2. Controllo Cloud (se non Premium in locale)
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) return false;

    const { data, error } = await supabase
      .from('premium_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!error && data) {
      await AsyncStorage.setItem('is_premium_user', 'true');
      return true;
    }
    return false;
  } catch (e) {
    return false;
  }
};

export const redeemCode = async (code: string): Promise<void> => {
  const cleanCode = code.trim().toUpperCase();
  const WHITELIST = ["PRO-EASYLIGA2026", "W@LCOME-PRO-MEMBER2026"];

  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) throw new Error("Connessione mancante. Attendi il login.");

  // MASTER BYPASS: Se il codice è nella whitelist, sblocchiamo subito
  if (WHITELIST.includes(cleanCode)) {
    await AsyncStorage.setItem('is_premium_user', 'true');
    // Registriamo comunque sul Cloud in background per coerenza
    supabase.from('premium_users').upsert([{ user_id: user.id }]).then(() => {});
    return;
  }

  // LOGICA ROBUSTA PER FUTURI UTENTI PAGANTI
  // 1. Verifica codice (Case-Insensitive con ilike)
  const { data: codeData, error: codeError } = await supabase
    .from('activation_codes')
    .select('*')
    .ilike('code', cleanCode)
    .eq('is_used', false)
    .maybeSingle();

  if (codeError || !codeData) {
    throw new Error("Codice non valido o già utilizzato.");
  }

  // 2. Segna codice come usato (Aggiornamento atomico)
  const { error: updateError } = await supabase
    .from('activation_codes')
    .update({
      is_used: true,
      used_by: user.id,
      used_at: new Date().toISOString()
    })
    .ilike('code', cleanCode);

  if (updateError) throw new Error("Errore durante l'attivazione. Riprova.");

  // 3. Registra Utente Premium
  const { error: premiumError } = await supabase
    .from('premium_users')
    .upsert([{ user_id: user.id }]);

  if (premiumError) throw new Error("Errore salvataggio profilo. Contatta il supporto.");

  // 4. Salvataggio locale definitivo
  await AsyncStorage.setItem('is_premium_user', 'true');
};

// --- GRUPPI ---

export const fetchGroups = async (): Promise<Group[]> => {
  let local: Group[] = [];
  let cloudCache: Group[] = [];

  try {
    const saved = await AsyncStorage.getItem('local_groups');
    if (saved) local = JSON.parse(saved).map((g: any) => ({ ...g, storage_type: 'local' }));
  } catch (e) {}

  try {
    const savedCloud = await AsyncStorage.getItem('cloud_groups_cache');
    if (savedCloud) cloudCache = JSON.parse(savedCloud);
  } catch (e) {}

  const allGroups = [...local];
  cloudCache.forEach(cg => {
    if (!allGroups.find(lg => lg.id === cg.id)) allGroups.push(cg);
  });

  for (const g of allGroups) {
    try {
      const pSaved = await AsyncStorage.getItem(`players_${g.id}`);
      g.player_count = pSaved ? JSON.parse(pSaved).length : 0;
    } catch (e) {
      g.player_count = 0;
    }
  }
  return allGroups;
};

const setNeedsSync = async (groupId: string) => {
  await AsyncStorage.setItem(`needs_sync_${groupId}`, 'true');
};

export const checkSyncNeeded = async (groupId: string): Promise<boolean> => {
  const localVal = await AsyncStorage.getItem(`needs_sync_${groupId}`);
  if (localVal === 'true') return true;

  try {
    const lastSync = await AsyncStorage.getItem(`last_sync_timestamp_${groupId}`);
    if (!lastSync) return false;

    const { data: gData } = await supabase.from('groups').select('updated_at').eq('id', groupId).maybeSingle();
    if (gData?.updated_at && new Date(gData.updated_at) > new Date(lastSync)) return true;

    const { data: pData } = await supabase.from('players').select('updated_at').eq('group_id', groupId).order('updated_at', { ascending: false }).limit(1);
    if (pData?.[0]?.updated_at && new Date(pData[0].updated_at) > new Date(lastSync)) return true;

    const { data: mData } = await supabase.from('matches').select('updated_at').eq('group_id', groupId).order('updated_at', { ascending: false }).limit(1);
    if (mData?.[0]?.updated_at && new Date(mData[0].updated_at) > new Date(lastSync)) return true;

  } catch (e) {
    console.log("Check update failed:", e);
  }

  return false;
};

export const syncCloudData = async (groupId?: string): Promise<Group | null> => {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;

    const joinedCloudIdsSaved = await AsyncStorage.getItem('joined_cloud_groups');
    const joinedCloudIds: string[] = joinedCloudIdsSaved ? JSON.parse(joinedCloudIdsSaved) : [];

    // Logica Semplice e Robusta: recuperiamo i gruppi cloud
    let allCloudGroups: any[] = [];

    if (user) {
      // 1. I gruppi che possiedo (Discovery automatica)
      const { data: owned } = await supabase.from('groups').select('*').eq('admin_id', user.id);
      if (owned) allCloudGroups = [...owned];
    }

    // 2. I gruppi a cui sono stato invitato (solo se ID è un UUID valido per evitare crash SQL)
    const validUuids = joinedCloudIds.filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id));
    if (validUuids.length > 0) {
      const { data: invited } = await supabase.from('groups').select('*').in('id', validUuids);
      if (invited) {
        invited.forEach(ig => {
          if (!allCloudGroups.find(ag => ag.id === ig.id)) allCloudGroups.push(ig);
        });
      }
    }

    let syncedGroup: Group | null = null;

    if (allCloudGroups.length > 0 || user) {
      const rolesSaved = await AsyncStorage.getItem('cloud_group_roles');
      const roles = rolesSaved ? JSON.parse(rolesSaved) : {};

      const existingCacheSaved = await AsyncStorage.getItem('cloud_groups_cache');
      const existingCache: Group[] = existingCacheSaved ? JSON.parse(existingCacheSaved) : [];

      const mapped = allCloudGroups.map(g => {
        let role: 'owner' | 'admin' | 'viewer' | 'member' = 'viewer';
        if (user && g.admin_id === user.id) role = 'owner';
        else if (roles[g.id]) role = roles[g.id];

        const cachedG = existingCache.find(cg => String(cg.id).trim() === String(g.id).trim());

        return {
          ...cachedG,
          ...g,
          num_matches_to_generate: g.num_matches_to_generate ?? cachedG?.num_matches_to_generate,
          use_spider_for_teams: g.use_spider_for_teams ?? cachedG?.use_spider_for_teams,
          show_spider_rating: g.show_spider_rating ?? cachedG?.show_spider_rating,
          show_hidden_players: g.show_hidden_players ?? cachedG?.show_hidden_players,
          show_birthday_notifications: g.show_birthday_notifications ?? cachedG?.show_birthday_notifications,
          use_dynamic_form: g.use_dynamic_form ?? cachedG?.use_dynamic_form,
          dynamic_form_enabled_at: g.dynamic_form_enabled_at ?? cachedG?.dynamic_form_enabled_at,
          storage_type: 'cloud',
          role
        };
      });

      await AsyncStorage.setItem('cloud_groups_cache', JSON.stringify(mapped));

      // Auto-Discovery: salviamo i nuovi ID trovati localmente per sessioni offline
      const newJoinedIds = Array.from(new Set([...joinedCloudIds, ...allCloudGroups.map(g => g.id)]));
      await AsyncStorage.setItem('joined_cloud_groups', JSON.stringify(newJoinedIds));

      if (groupId) syncedGroup = mapped.find(mg => String(mg.id).trim() === String(groupId).trim()) || null;
    }

    // Sincronizzazione dati specifici del gruppo (se richiesto)
    if (groupId) {
      const safeGid = String(groupId).trim();
      // Solo se è un UUID valido procediamo con la fetch di players/matches
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(safeGid)) {
        const [pRes, mRes] = await Promise.all([
          supabase.from('players').select('*').eq('group_id', safeGid),
          supabase.from('matches').select('*').eq('group_id', safeGid).neq('team_a_name', 'METADATA').order('date', { ascending: false })
        ]);

        if (mRes.data) {
          const cleanMatches = mRes.data.filter(m => m.team_a_name !== 'METADATA' && m.team_b_name !== 'METADATA');
          await persistLocalMatches(safeGid, cleanMatches);
        }

        if (pRes.data) {
          const existingLocal = await AsyncStorage.getItem(`players_${safeGid}`);
          const localPlayers: Player[] = existingLocal ? JSON.parse(existingLocal) : [];

          const mergedPlayers = pRes.data.map((cp: any) => {
            const lp = localPlayers.find(p => p.id === cp.id || (p.nickname && cp.nickname && p.nickname.trim().toLowerCase() === cp.nickname.trim().toLowerCase()));
            return {
              ...cp,
              initial_strength: cp.initial_strength ?? lp?.initial_strength ?? cp.strength,
              activation_spider_score: cp.activation_spider_score ?? lp?.activation_spider_score,
              last_spider_score: cp.last_spider_score ?? lp?.last_spider_score,
              form_trend: cp.form_trend || lp?.form_trend || 'neutral',
            };
          });

          // Deduplicazione per nickname per evitare doppioni tra local temporary id e Supabase UUID
          const uniqueCloudMap = new Map<string, any>();
          mergedPlayers.forEach(p => {
            if (!p.nickname) return;
            const nickKey = p.nickname.trim().toLowerCase();
            const existing = uniqueCloudMap.get(nickKey);
            if (!existing || (p.id && p.id.length > 20 && (!existing.id || existing.id.length <= 20))) {
              uniqueCloudMap.set(nickKey, p);
            }
          });

          await AsyncStorage.setItem(`players_${safeGid}`, JSON.stringify(Array.from(uniqueCloudMap.values())));
        }

        await AsyncStorage.removeItem(`needs_sync_${safeGid}`);
        await AsyncStorage.setItem(`last_sync_timestamp_${safeGid}`, new Date().toISOString());
      }
    }
    return syncedGroup;
  } catch (e) {
    console.warn("Sync error:", e);
    return null;
  }
};

export const createGroup = async (name: string, storageType: 'local' | 'cloud' = 'local'): Promise<void> => {
  return createGroupExtended(name, storageType, {});
};

export const createGroupExtended = async (name: string, storageType: 'local' | 'cloud', options: Partial<Group>): Promise<void> => {
  const newGroupId = Math.random().toString(36).substring(7);
  const newGroup: Group = {
    id: newGroupId, name, player_count: 0, role: 'owner', storage_type: storageType,
    group_type: options.group_type || 'championship',
    num_teams: options.num_teams || 4,
    num_groups: options.num_groups || 1,
    show_scorers: true, show_assists: true, use_bonus: true, bonus_goals_threshold: 2, bonus_assists_threshold: 2,
    use_clean_sheet_bonus: true, use_gk_bonus: true, gk_bonus_threshold: 5, points_win: options.points_win ?? 3, points_draw: options.points_draw ?? 1,
    tie_breaker_1: 'ratio', tie_breaker_2: 'incisivity'
  };

  if (storageType === 'local') {
    const groups = await fetchGroups();
    const localOnly = groups.filter(g => g.storage_type === 'local');
    await AsyncStorage.setItem('local_groups', JSON.stringify([...localOnly, newGroup]));
  } else {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.from('groups').insert([{
      name, storage_type: 'cloud', admin_id: user?.id,
      group_type: newGroup.group_type, num_teams: newGroup.num_teams, num_groups: newGroup.num_groups,
      show_scorers: newGroup.show_scorers, show_assists: newGroup.show_assists, use_bonus: newGroup.use_bonus,
      bonus_goals_threshold: newGroup.bonus_goals_threshold, bonus_assists_threshold: newGroup.bonus_assists_threshold,
      use_clean_sheet_bonus: newGroup.use_clean_sheet_bonus, use_gk_bonus: newGroup.use_gk_bonus,
      gk_bonus_threshold: newGroup.gk_bonus_threshold,
      gk_bonus_excluded_roles: newGroup.gk_bonus_excluded_roles || [],
      use_balance_bonus: newGroup.use_balance_bonus,
      points_win: newGroup.points_win, points_draw: newGroup.points_draw
    }]).select().single();


    if (error) throw error;
    if (data) {
      const joinedSaved = await AsyncStorage.getItem('joined_cloud_groups');
      const joined: string[] = joinedSaved ? JSON.parse(joinedSaved) : [];
      if (!joined.includes(data.id)) {
        await AsyncStorage.setItem('joined_cloud_groups', JSON.stringify([...joined, data.id]));
      }

      // IMPORTANTE: Salviamo subito il ruolo di owner localmente per evitare il bug "Solo Lettura"
      const rolesSaved = await AsyncStorage.getItem('cloud_group_roles');
      const roles = rolesSaved ? JSON.parse(rolesSaved) : {};
      roles[data.id] = 'owner';
      await AsyncStorage.setItem('cloud_group_roles', JSON.stringify(roles));

      await syncCloudData();
    }
  }
};

export const updateGroup = async (groupId: string, updates: Partial<Group> | string): Promise<Group> => {
  const payload = typeof updates === 'string' ? { name: updates } : updates;
  const groups = await fetchGroups();
  const group = groups.find(g => g.id === groupId);
  if (!group) throw new Error('Gruppo non trovato');

  if (group.storage_type === 'local') {
    const updated = { ...group, ...payload };
    const localGroups = groups.filter(g => g.storage_type === 'local').map(g => g.id === groupId ? updated : g);
    await AsyncStorage.setItem('local_groups', JSON.stringify(localGroups));
    return updated as Group;
  } else {
    await setNeedsSync(groupId);
    // Ottimizzazione: aggiorniamo la cache locale subito per rendere l'interfaccia reattiva
    // anche se il cloud ha un errore di schema temporaneo (colonne mancanti)
    const cloudCacheSaved = await AsyncStorage.getItem('cloud_groups_cache');
    if (cloudCacheSaved) {
      const cloudCache = JSON.parse(cloudCacheSaved);
      const updatedCache = cloudCache.map((g: any) => g.id === groupId ? { ...g, ...payload } : g);
      await AsyncStorage.setItem('cloud_groups_cache', JSON.stringify(updatedCache));
    }

    try {
      const { data, error } = await supabase.from('groups').update(payload).eq('id', groupId).select().single();

      if (error) {
        console.warn("Cloud update failure, saving locally as fallback:", error);
        return { ...group, ...payload, storage_type: 'cloud' } as Group;
      }

      const merged = { ...group, ...data, ...payload, storage_type: 'cloud' } as Group;
      if (cloudCacheSaved) {
        const cloudCache = JSON.parse(cloudCacheSaved);
        const updatedCache = cloudCache.map((g: any) => g.id === groupId ? merged : g);
        await AsyncStorage.setItem('cloud_groups_cache', JSON.stringify(updatedCache));
      }

      return merged;
    } catch (err) {
      return { ...group, ...payload, storage_type: 'cloud' } as Group;
    }
  }
};

export const leaveGroup = async (groupId: string): Promise<void> => {
  try {
    const joinedSaved = await AsyncStorage.getItem('joined_cloud_groups');
    if (joinedSaved) {
      const joined: string[] = JSON.parse(joinedSaved);
      await AsyncStorage.setItem('joined_cloud_groups', JSON.stringify(joined.filter(id => id !== groupId)));
    }
    await AsyncStorage.removeItem(`players_${groupId}`);
    await clearMatchesStorage(groupId);
    const localSaved = await AsyncStorage.getItem('local_groups');
    if (localSaved) {
      const localGroups = JSON.parse(localSaved);
      await AsyncStorage.setItem('local_groups', JSON.stringify(localGroups.filter((g: any) => g.id !== groupId)));
    }
    await syncCloudData();
  } catch (e) {
    console.error("Leave group error:", e);
  }
};

export const deleteGroup = async (groupId: string): Promise<void> => {
  const groups = await fetchGroups();
  const group = groups.find(g => g.id === groupId);
  if (!group) return;

  if (group.storage_type === 'local') {
    const filtered = groups.filter(g => g.id !== groupId && g.storage_type === 'local');
    await AsyncStorage.setItem('local_groups', JSON.stringify(filtered));

    // Pulizia accurata di tutti i dati locali associati al gruppo
    await AsyncStorage.removeItem(`players_${groupId}`);
    await clearMatchesStorage(groupId);
    await AsyncStorage.removeItem(`needs_sync_${groupId}`);
    await AsyncStorage.removeItem(`last_sync_timestamp_${groupId}`);
    await AsyncStorage.removeItem(`override_links_${groupId}`);
  } else {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Autenticazione richiesta");

    if (group.role === 'owner' || group.admin_id === user.id) {
       // Eliminiamo prima i dati correlati per evitare errori di vincoli (Foreign Keys)
       await supabase.from('players').delete().eq('group_id', groupId);
       await supabase.from('matches').delete().eq('group_id', groupId);

       const { error } = await supabase.from('groups').delete().eq('id', groupId);
       if (error) throw error;

       const joinedSaved = await AsyncStorage.getItem('joined_cloud_groups');
       if (joinedSaved) {
         const joined: string[] = JSON.parse(joinedSaved);
         await AsyncStorage.setItem('joined_cloud_groups', JSON.stringify(joined.filter(id => id !== groupId)));
       }
       await AsyncStorage.removeItem(`players_${groupId}`);
       await clearMatchesStorage(groupId);

       // Pulizia immediata della cache locale
       const cloudCacheSaved = await AsyncStorage.getItem('cloud_groups_cache');
       if (cloudCacheSaved) {
         const cloudCache = JSON.parse(cloudCacheSaved);
         await AsyncStorage.setItem('cloud_groups_cache', JSON.stringify(cloudCache.filter((g: any) => g.id !== groupId)));
       }

       await syncCloudData();
    } else {
       throw new Error("Solo il proprietario può eliminare il gruppo definitivamente dal cloud.");
    }
  }
};

export const joinGroup = async (token: string): Promise<void> => {
  const { data, error } = await supabase.from('groups').select('*').or(`id.eq.${token},admin_token.eq.${token},viewer_token.eq.${token}`).maybeSingle();
  if (error || !data) throw new Error('Token non valido');
  let role: 'owner' | 'admin' | 'viewer' = 'viewer';
  if (token === data.id) role = 'owner';
  else if (token === data.admin_token) role = 'admin';
  const joinedSaved = await AsyncStorage.getItem('joined_cloud_groups');
  const joined: string[] = joinedSaved ? JSON.parse(joinedSaved) : [];
  if (!joined.includes(data.id)) await AsyncStorage.setItem('joined_cloud_groups', JSON.stringify([...joined, data.id]));
  const rolesSaved = await AsyncStorage.getItem('cloud_group_roles');
  const roles = rolesSaved ? JSON.parse(rolesSaved) : {};
  roles[data.id] = role;
  await AsyncStorage.setItem('cloud_group_roles', JSON.stringify(roles));
  await syncCloudData(data.id);
};

// --- GIOCATORI ---

export const fetchPlayers = async (params: { group_id: string; search?: string; role?: string }): Promise<Player[]> => {
  let players: any[] = [];
  const saved = await AsyncStorage.getItem(`players_${params.group_id}`);

  if (saved) {
    players = JSON.parse(saved);
  } else {
    // FALLBACK CLOUD: Se non abbiamo dati locali, proviamo a scaricarli da Supabase
    try {
      const { data, error } = await supabase
        .from('players')
        .select('*')
        .eq('group_id', params.group_id);

      if (!error && data && data.length > 0) {
        players = data;
        await AsyncStorage.setItem(`players_${params.group_id}`, JSON.stringify(data));
      }
    } catch (e) {
      console.warn("Cloud players fallback failed:", e);
    }
  }

  const metaSaved = await AsyncStorage.getItem(`metadata_${params.group_id}`);
  const cloudMeta = metaSaved ? JSON.parse(metaSaved) : {};
  const pFormData = cloudMeta.players_form_data || {};

  const mapped = await Promise.all(players.map(async p => {
    let isHidden = p.is_hidden;
    const override = await AsyncStorage.getItem(`player_hidden_${p.id}`);
    if (override !== null) {
      isHidden = override === 'true';
    }
    const pMeta = pFormData[p.id] || {};
    return {
      ...p,
      initial_strength: p.initial_strength !== null && p.initial_strength !== undefined ? Number(p.initial_strength) : (pMeta.initial_strength ?? p.strength),
      activation_spider_score: p.activation_spider_score !== null && p.activation_spider_score !== undefined ? Number(p.activation_spider_score) : pMeta.activation_spider_score,
      last_spider_score: p.last_spider_score !== null && p.last_spider_score !== undefined ? Number(p.last_spider_score) : pMeta.last_spider_score,
      form_trend: p.form_trend || pMeta.form_trend || 'neutral',
      is_hidden: isHidden === true,
      age: p.date_of_birth ? calculateAge(p.date_of_birth) : (p.age || 0)
    };
  }));

  const uniqueMap = new Map<string, any>();
  mapped.forEach(p => {
    if (!p.nickname) return;
    const nickKey = p.nickname.trim().toLowerCase();
    const existing = uniqueMap.get(nickKey);
    if (!existing || (p.id && String(p.id).length > 20 && (!existing.id || String(existing.id).length <= 20))) {
      uniqueMap.set(nickKey, p);
    }
  });

  const deduplicated = Array.from(uniqueMap.values());
  if (deduplicated.length < mapped.length) {
    // Svuotiamo i duplicati residui anche dall'AsyncStorage locale
    await AsyncStorage.setItem(`players_${params.group_id}`, JSON.stringify(deduplicated));
  }

  let filtered = deduplicated;
  if (params.search) filtered = filtered.filter(p => p.nickname.toLowerCase().includes(params.search!.toLowerCase()));
  if (params.role) filtered = filtered.filter(p => p.role === params.role);
  return filtered;
};

export const savePlayer = async (player: Partial<Player> & { group_id: string }): Promise<void> => {
  const groups = await fetchGroups();
  const group = groups.find(g => g.id === player.group_id);
  const players = await fetchPlayers({ group_id: player.group_id });

  // Controllo duplicati nickname (escludendo se stessi in caso di update)
  const isDuplicate = players.some(p =>
    p.nickname.toLowerCase().trim() === player.nickname?.toLowerCase().trim() &&
    p.id !== player.id
  );

  if (isDuplicate) {
    throw new Error(`Esiste già un giocatore con il nickname "${player.nickname}" in questo gruppo.`);
  }

  const existingPlayer = players.find(p => p.id === player.id || (player.nickname && p.nickname?.toLowerCase().trim() === player.nickname.toLowerCase().trim()));
  const initialStr = player.initial_strength ?? existingPlayer?.initial_strength ?? player.strength;

  let playerWithId = {
    ...existingPlayer,
    ...player,
    id: player.id || existingPlayer?.id || Math.random().toString(36).substring(7),
    initial_strength: initialStr
  } as Player;

  if (player.is_hidden !== undefined) {
    await AsyncStorage.setItem(`player_hidden_${playerWithId.id}`, String(playerWithId.is_hidden));
    if (group) {
      const currentHiddenSet = new Set<string>(group.hidden_player_ids || []);
      if (playerWithId.is_hidden) {
        currentHiddenSet.add(playerWithId.id);
      } else {
        currentHiddenSet.delete(playerWithId.id);
      }
      const updatedHiddenIds = Array.from(currentHiddenSet);
      group.hidden_player_ids = updatedHiddenIds;
      await updateGroup(player.group_id, { hidden_player_ids: updatedHiddenIds });
    }
  }

  if (group?.storage_type === 'cloud') {
    await setNeedsSync(player.group_id);
    const dataToSave: any = {
      nickname: playerWithId.nickname,
      name: playerWithId.name,
      surname: playerWithId.surname,
      phone: playerWithId.phone,
      date_of_birth: playerWithId.date_of_birth,
      role: playerWithId.role,
      strength: playerWithId.strength,
      group_id: playerWithId.group_id,
      is_hidden: playerWithId.is_hidden,
      initial_strength: playerWithId.initial_strength,
      activation_spider_score: playerWithId.activation_spider_score,
      last_spider_score: playerWithId.last_spider_score,
      form_trend: playerWithId.form_trend || 'neutral'
    };

    try {
      if (playerWithId.id && playerWithId.id.length > 20) {
        dataToSave.id = playerWithId.id;
        await supabase.from('players').update(dataToSave).eq('id', playerWithId.id);
      } else {
        const { data: inserted, error: insertErr } = await supabase
          .from('players')
          .insert([dataToSave])
          .select('*')
          .single();

        if (!insertErr && inserted?.id) {
          playerWithId.id = inserted.id;
        }
      }
    } catch (e) {
      delete dataToSave.is_hidden;
      delete dataToSave.initial_strength;
      delete dataToSave.activation_spider_score;
      delete dataToSave.last_spider_score;
      delete dataToSave.form_trend;
      try {
        if (playerWithId.id && playerWithId.id.length > 20) {
          await supabase.from('players').update(dataToSave).eq('id', playerWithId.id);
        } else {
          const { data: inserted } = await supabase
            .from('players')
            .insert([dataToSave])
            .select('*')
            .single();

          if (inserted?.id) {
            playerWithId.id = inserted.id;
          }
        }
      } catch (err) {}
    }
  }

  // Verifichiamo se il giocatore existe già in QUESTO gruppo (per decidere se fare update o insert)
  const existsIndex = players.findIndex(p => p.id === playerWithId.id || (p.nickname && playerWithId.nickname && p.nickname.toLowerCase().trim() === playerWithId.nickname.toLowerCase().trim()));
  let updatedLocal: Player[];
  if (existsIndex !== -1) {
    updatedLocal = [...players];
    updatedLocal[existsIndex] = playerWithId;
  } else {
    updatedLocal = [...players, playerWithId];
  }

  // Pulizia finale da duplicati di nickname prima di salvare
  const uniqueLocalMap = new Map<string, Player>();
  updatedLocal.forEach(p => {
    if (!p.nickname) return;
    const nickKey = p.nickname.trim().toLowerCase();
    const existing = uniqueLocalMap.get(nickKey);
    if (!existing || (p.id && String(p.id).length > 20 && (!existing.id || String(existing.id).length <= 20))) {
      uniqueLocalMap.set(nickKey, p);
    }
  });

  await AsyncStorage.setItem(`players_${player.group_id}`, JSON.stringify(Array.from(uniqueLocalMap.values())));
};

export const deletePlayer = async (playerId: string): Promise<void> => {
  const groups = await fetchGroups();
  for (const g of groups) {
    const players = await fetchPlayers({ group_id: g.id });
    if (players.find(p => p.id === playerId)) {
      if (g.storage_type === 'local') await AsyncStorage.setItem(`players_${g.id}`, JSON.stringify(players.filter(p => p.id !== playerId)));
      else { await setNeedsSync(g.id); await supabase.from('players').delete().eq('id', playerId); }
      return;
    }
  }
};

// --- PARTITE ---

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const getTeamLogoKey = (groupId: string, teamName: string) =>
  `team_logo_${String(groupId).trim()}_${encodeURIComponent(String(teamName || '').trim().toLowerCase())}`;

const persistTeamLogos = async (groupId: string, list: Match[]): Promise<void> => {
  const safeGid = String(groupId).trim();
  const logoByName = new Map<string, string>();
  list.forEach(m => {
    if (m.team_a_name && m.team_a_logo) logoByName.set(m.team_a_name, m.team_a_logo);
    if (m.team_b_name && m.team_b_logo) logoByName.set(m.team_b_name, m.team_b_logo);
  });

  for (const [teamName, logo] of logoByName.entries()) {
    // Evita di salvare un singolo logo > 1.4MB in SQLite (CursorWindow 2MB)
    if (!logo || logo.length > 1400000) continue;
    try {
      await AsyncStorage.setItem(getTeamLogoKey(safeGid, teamName), logo);
    } catch (e) {
      console.warn(`Impossibile salvare logo squadra ${teamName}:`, e);
    }
  }
};

const hydrateTeamLogos = async (groupId: string, list: Match[]): Promise<Match[]> => {
  const safeGid = String(groupId).trim();
  const missingNames = new Set<string>();
  list.forEach(m => {
    if (m.team_a_name && !m.team_a_logo) missingNames.add(m.team_a_name);
    if (m.team_b_name && !m.team_b_logo) missingNames.add(m.team_b_name);
  });

  if (missingNames.size === 0) return list;

  const namesArr = Array.from(missingNames);
  const keys = namesArr.map(n => getTeamLogoKey(safeGid, n));
  const logoMap: Record<string, string> = {};

  try {
    const entries = await AsyncStorage.multiGet(keys);
    entries.forEach(([_, val], idx) => {
      if (val) logoMap[namesArr[idx]] = val;
    });
  } catch (e) {
    // Fallback singolo se una chiave singola supera CursorWindow
    for (let i = 0; i < keys.length; i++) {
      try {
        const val = await AsyncStorage.getItem(keys[i]);
        if (val) logoMap[namesArr[i]] = val;
      } catch {
        try { await AsyncStorage.removeItem(keys[i]); } catch {}
      }
    }
  }

  return list.map(m => ({
    ...m,
    team_a_logo: m.team_a_logo || (m.team_a_name ? logoMap[m.team_a_name] : undefined),
    team_b_logo: m.team_b_logo || (m.team_b_name ? logoMap[m.team_b_name] : undefined),
  }));
};

const persistLocalMatches = async (groupId: string, list: Match[]): Promise<void> => {
  const safeGid = String(groupId).trim();
  await persistTeamLogos(safeGid, list);

  // Salviamo i match senza duplicare i base64 dei loghi dentro matches_${groupId}
  // così la riga SQLite resta leggerissima (< 50KB) ed evita il limite CursorWindow (2MB) su Android
  const stripped = list.map(m => {
    const { team_a_logo, team_b_logo, ...rest } = m;
    return rest;
  });

  await AsyncStorage.setItem(`matches_${safeGid}`, JSON.stringify(stripped));
};

const clearMatchesStorage = async (groupId: string): Promise<void> => {
  const safeGid = String(groupId).trim();
  await AsyncStorage.removeItem(`matches_${safeGid}`);
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const logoPrefix = `team_logo_${safeGid}_`;
    const logoKeys = allKeys.filter(k => k.startsWith(logoPrefix));
    if (logoKeys.length > 0) {
      await AsyncStorage.multiRemove(logoKeys);
    }
  } catch (e) {
    console.warn("Cleanup team logos error:", e);
  }
};

export const fetchMatches = async (groupId: string): Promise<Match[]> => {
  const safeGid = String(groupId).trim();

  // 1. Priorità Assoluta: Cache Locale (Orologio Svizzero)
  try {
    const saved = await AsyncStorage.getItem(`matches_${safeGid}`);
    if (saved) {
      const parsed: Match[] = JSON.parse(saved);
      return await hydrateTeamLogos(safeGid, parsed);
    }
  } catch (e: any) {
    console.warn(`Errore lettura cache matches_${safeGid} (CursorWindow/Overflow):`, e);
    try {
      await AsyncStorage.removeItem(`matches_${safeGid}`);
    } catch {}
  }

  // 2. Fallback Cloud solo se cache vuota e groupId è UUID valido
  if (UUID_REGEX.test(safeGid)) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .eq('group_id', safeGid)
        .order('date', { ascending: false });

      if (!error && data && data.length > 0) {
        try {
          await persistLocalMatches(safeGid, data);
        } catch (w) {
          console.warn("Non è stato possibile aggiornare la cache locale matches:", w);
        }
        return await hydrateTeamLogos(safeGid, data);
      }
    } catch (e) {
      console.warn(`Errore fallback cloud per ${safeGid}:`, e);
    }
  }

  return [];
};

export const fetchGroupInfo = async (groupId: string): Promise<Partial<Group> | null> => {
  try {
    const { data, error } = await supabase
      .from('groups')
      .select('id, name, group_type, num_groups')
      .eq('id', groupId)
      .maybeSingle();

    if (!error && data) return data as Group;
  } catch (e) {}
  return null;
};

export const saveMatchResult = async (match: Match): Promise<void> => {
  const groups = await fetchGroups();
  const group = groups.find(g => String(g.id).trim() === String(match.group_id).trim());
  const matches = await fetchMatches(match.group_id);
  const matchWithId = { ...match, id: match.id || Math.random().toString(36).substring(7) };
  const updatedLocal = match.id ? matches.map(m => m.id === match.id ? matchWithId : m) : [matchWithId, ...matches];

  await persistLocalMatches(match.group_id, updatedLocal);
  if (group?.storage_type === 'cloud') {
    await setNeedsSync(match.group_id);
    const dataToSave: any = {
      group_id: match.group_id,
      team_a_players: match.team_a_players,
      team_b_players: match.team_b_players,
      team_a_score: match.team_a_score,
      team_b_score: match.team_b_score,
      team_a_name: match.team_a_name,
      team_b_name: match.team_b_name,
      date: match.date,
      goals: match.goals || {},
      assists: match.assists || {},
      team_a_own_goals: match.team_a_own_goals || 0,
      team_b_own_goals: match.team_b_own_goals || 0,
      description: match.description || '',
      team_a_color: match.team_a_color || 'Bianca',
      team_b_color: match.team_b_color || 'Rossa',
      location: match.location || '',
      status: match.status || 'played',
      match_phase: match.match_phase || 'group',
      tournament_group: match.tournament_group || 0,
      team_a_penalties: match.team_a_penalties || 0,
      team_b_penalties: match.team_b_penalties || 0,
      team_a_placeholder: match.team_a_placeholder || '',
      team_b_placeholder: match.team_b_placeholder || '',
      exclude_def_bonus: match.exclude_def_bonus || false
    };

    // Aggiungiamo i nuovi campi solo se definiti per evitare errori di schema su DB non aggiornati
    if (match.knockout_index !== undefined) dataToSave.knockout_index = match.knockout_index;

    try {
      let res;
      if (match.id && match.id.length > 20) {
        res = await supabase.from('matches').update(dataToSave).eq('id', match.id).select().single();
      } else {
        res = await supabase.from('matches').insert([dataToSave]).select().single();
      }

      if (!res.error && res.data) {
        // Aggiorniamo il match locale con l'ID reale generato da Supabase
        const realMatch = { ...matchWithId, ...res.data };
        const finalMatches = updatedLocal.map(m => m.id === matchWithId.id ? realMatch : m);
        await persistLocalMatches(match.group_id, finalMatches);
      } else if (res.error) {
        console.warn("Supabase Sync Warning:", res.error.message);

        // Fallback: se l'errore è dovuto a una colonna mancante (es. knockout_index), riproviamo senza quel campo
        if (res.error.message.includes("column") && res.error.message.includes("does not exist")) {
           const fallbackData = { ...dataToSave };
           delete fallbackData.knockout_index;
           delete fallbackData.team_a_penalties;
           delete fallbackData.team_b_penalties;
           delete fallbackData.exclude_def_bonus;

           if (match.id && match.id.length > 20) {
             await supabase.from('matches').update(fallbackData).eq('id', match.id);
           } else {
             await supabase.from('matches').insert([fallbackData]);
           }
        }
      }
    } catch (e) {
      console.error("Cloud match save error:", e);
    }
  }
};

export const deleteMatch = async (matchId: string): Promise<void> => {
  const groups = await fetchGroups();
  for (const g of groups) {
    const matches = await fetchMatches(g.id);
    if (matches.find(m => m.id === matchId)) {
      const remaining = matches.filter(m => m.id !== matchId);
      await persistLocalMatches(g.id, remaining);
      if (g.storage_type === 'cloud') {
        await setNeedsSync(g.id);
        await supabase.from('matches').delete().eq('id', matchId);
      }
      return;
    }
  }
};

export const resetTournamentResults = async (groupId: string): Promise<void> => {
  const groups = await fetchGroups();
  const group = groups.find(g => String(g.id).trim() === String(groupId).trim());
  if (!group) return;

  const matches = await fetchMatches(groupId);
  const resetMatches = matches.map(m => ({
    ...m,
    team_a_score: 0,
    team_b_score: 0,
    team_a_own_goals: 0,
    team_b_own_goals: 0,
    team_a_penalties: 0,
    team_b_penalties: 0,
    goals: {},
    assists: {},
    status: 'scheduled' as const
  }));

  await persistLocalMatches(groupId, resetMatches);
  if (group.storage_type === 'cloud') {
    await setNeedsSync(groupId);
    // In Supabase we update multiple rows matching the group_id
    // Resetting all matches of the group to initial state
    await supabase
      .from('matches')
      .update({
        team_a_score: 0,
        team_b_score: 0,
        team_a_own_goals: 0,
        team_b_own_goals: 0,
        team_a_penalties: 0,
        team_b_penalties: 0,
        goals: {},
        assists: {},
        status: 'scheduled'
      })
      .eq('group_id', groupId);
  }
};

export const resetTournament = async (groupId: string): Promise<void> => {
  const groups = await fetchGroups();
  const group = groups.find(g => String(g.id).trim() === String(groupId).trim());
  if (!group) return;

  await clearMatchesStorage(groupId);
  if (group.storage_type === 'cloud') {
    await setNeedsSync(groupId);
    await supabase.from('matches').delete().eq('group_id', groupId);
  }
};

export const calculateStandings = async (groupId: string, playersData?: Player[], matchesData?: Match[]): Promise<PlayerStats[]> => {
  const players = playersData || await fetchPlayers({ group_id: groupId });
  const matches = matchesData || await fetchMatches(groupId);
  const groups = await fetchGroups();
  const group = groups.find(g => String(g.id).trim() === String(groupId).trim());
  const statsMap: Record<string, PlayerStats> = {};

  const personalBonuses: Record<string, number> = {};
  const defenseBonuses: Record<string, number> = {};

  players.forEach(p => {
    const safeId = String(p.id).trim();
    statsMap[safeId] = {
      player_id: safeId,
      nickname: p.nickname,
      role: p.role,
      played: 0, won: 0, drawn: 0, lost: 0, points: 0,
      goals_done: 0, goals_suffered: 0,
      individual_goals: 0, individual_assists: 0,
      clean_sheets: 0, incisivity: 0,
      bonus_points: 0,
      personal_bonus_count: 0,
      defense_bonus_count: 0,
      tournament_count: 0,
      tournament_bonus_points: 0,
      tournament_details: [],
      career_divisor: 0,
      total_opponent_strength: 0,
      avg_opponent_strength: 0
    };
    personalBonuses[safeId] = 0;
    defenseBonuses[safeId] = 0;
  });



  const allMatches = [...matches];

  // LOGICA CHIRURGICA: Se il gruppo ha dei tornei collegati e l'opzione è attiva, carichiamo anche quei match
  if (group?.import_linked_data && group.linked_group_ids && group.linked_group_ids.length > 0) {
    const weight = group.tournament_match_weight || 1;
    const winBonus = group.tournament_win_bonus || 0;

    for (const linkedId of group.linked_group_ids) {
      try {
        const [linkedMatches, linkedPlayers] = await Promise.all([
          fetchMatches(linkedId),
          fetchPlayers({ group_id: linkedId })
        ]);

        // Contrassegniamo i match del torneo per farli valere secondo il peso impostato
        // Includiamo i giocatori del torneo per poter risolvere gli ID in Nickname
        const weightedMatches = linkedMatches.map(lm => ({
          ...lm,
          is_linked: true,
          weight,
          _tournamentPlayers: linkedPlayers
        }));
        allMatches.push(...weightedMatches);

        const linkedGroupObj = groups.find(g => String(g.id).trim() === String(linkedId).trim());
        const tName = linkedGroupObj?.name || `Torneo ${linkedId}`;

        // Set delle squadre che hanno già ricevuto un premio/posizione per evitare sovrapposizioni
        const usedTeamsInTournament = new Set<string>();
        // Set dei giocatori che hanno già ricevuto un premio in questo torneo per evitare che lo stesso giocatore sia 1°, 2° e 3°
        const awardedPlayerIdsInTournament = new Set<string>();

        // Mappatura automatica dei placeholder (es. "1-G1") ai nomi delle squadre qualificate
        const qualifiedTeamsMap: Record<string, string> = {};
        const maxGroups = linkedGroupObj?.num_groups || 1;
        for (let gNum = 1; gNum <= maxGroups; gNum++) {
          const teamStats: Record<string, any> = {};
          const gironeMatches = linkedMatches.filter(m => (!m.match_phase || m.match_phase === 'group') && Number(m.tournament_group || 1) === gNum);
          gironeMatches.forEach(m => {
            if (!teamStats[m.team_a_name]) teamStats[m.team_a_name] = { name: m.team_a_name, points: 0, dg: 0, gf: 0 };
            if (!teamStats[m.team_b_name]) teamStats[m.team_b_name] = { name: m.team_b_name, points: 0, dg: 0, gf: 0 };
          });
          gironeMatches.filter(m => m.status === 'played').forEach(m => {
            const sA = teamStats[m.team_a_name];
            const sB = teamStats[m.team_b_name];
            if (sA && sB) {
              sA.gf += (m.team_a_score || 0); sA.dg += (m.team_a_score || 0) - (m.team_b_score || 0);
              sB.gf += (m.team_b_score || 0); sB.dg += (m.team_b_score || 0) - (m.team_a_score || 0);
              if (m.team_a_score > m.team_b_score) sA.points += (linkedGroupObj?.points_win ?? 3);
              else if (m.team_b_score > m.team_a_score) sB.points += (linkedGroupObj?.points_win ?? 3);
              else { sA.points += (linkedGroupObj?.points_draw ?? 1); sB.points += (linkedGroupObj?.points_draw ?? 1); }
            }
          });
          const sorted = Object.values(teamStats).sort((a, b) => b.points - a.points || b.dg - a.dg || b.gf - a.gf);
          sorted.forEach((team, idx) => {
            qualifiedTeamsMap[`${idx + 1}-G${gNum}`] = team.name;
          });
        }

        const resolveLinkedTeamName = (m: Match, side: 'a' | 'b'): string => {
          const placeholder = side === 'a' ? m.team_a_placeholder : m.team_b_placeholder;
          const name = side === 'a' ? m.team_a_name : m.team_b_name;
          const isGeneric = (n: string | undefined) => !n || n.toLowerCase().startsWith('vincitore') || n.toLowerCase().startsWith('squadra') || n.toLowerCase().includes('-g');

          if (placeholder) {
            if (placeholder.includes('-G') && qualifiedTeamsMap[placeholder]) {
              return qualifiedTeamsMap[placeholder];
            }
            if (placeholder.toUpperCase().startsWith('W-I')) {
              const refIdx = parseInt(placeholder.substring(3));
              const refMatch = linkedMatches.find(x => x.knockout_index === refIdx) ||
                               linkedMatches.find(x => x.description?.toLowerCase().includes(`incontro ${refIdx}`) || x.description?.toLowerCase().includes(`inc. ${refIdx}`));
              if (refMatch && refMatch.status === 'played') {
                const sA = Number(refMatch.team_a_score || 0), sB = Number(refMatch.team_b_score || 0);
                const pA = Number(refMatch.team_a_penalties || 0), pB = Number(refMatch.team_b_penalties || 0);
                const aWins = sA > sB || (sA === sB && pA > pB);
                return resolveLinkedTeamName(refMatch, aWins ? 'a' : 'b');
              }
            }
          }
          if (name && !isGeneric(name)) return name;
          return name || '';
        };

        // Mappatura precisa ed esaustiva di ogni squadra del torneo a tutti i suoi player IDs
        const getExactTeamPlayers = (targetTeamName: string): string[] => {
          if (!targetTeamName) return [];
          const normTarget = targetTeamName.trim().toLowerCase();
          const pids = new Set<string>();

          // 1. Cerchiamo prima tra i match della fase a gironi (dove i nomi squadra sono espliciti e i roster definiti all'origine)
          const groupMatches = linkedMatches.filter(m => !m.match_phase || m.match_phase === 'group');

          groupMatches.forEach(m => {
            if ((m.team_a_name || '').trim().toLowerCase() === normTarget && m.team_a_players) {
              m.team_a_players.forEach(p => pids.add(String(p).trim()));
            }
            if ((m.team_b_name || '').trim().toLowerCase() === normTarget && m.team_b_players) {
              m.team_b_players.forEach(p => pids.add(String(p).trim()));
            }
          });

          // 2. Se non trovata nei gironi con nome esplicito, cerchiamo in qualsiasi match del torneo con nome esplicito
          if (pids.size === 0) {
            linkedMatches.forEach(m => {
              if ((m.team_a_name || '').trim().toLowerCase() === normTarget && m.team_a_players) {
                m.team_a_players.forEach(p => pids.add(String(p).trim()));
              }
              if ((m.team_b_name || '').trim().toLowerCase() === normTarget && m.team_b_players) {
                m.team_b_players.forEach(p => pids.add(String(p).trim()));
              }
            });
          }

          return Array.from(pids);
        };

        const assignBonusForTeam = (teamName: string, directTids: string[], amount: number, label: string, tournamentName: string) => {
          if (!teamName && (!directTids || directTids.length === 0)) return;

          let pids = getExactTeamPlayers(teamName);
          (directTids || []).forEach(id => {
            if (id) pids.push(String(id).trim());
          });

          if (pids.length === 0) return;

          const targetNicknames = new Set<string>();
          const targetPids = new Set<string>();

          pids.forEach(id => {
            const cleanId = String(id).trim();
            targetPids.add(cleanId);

            const lp = linkedPlayers.find(x => String(x.id).trim() === cleanId);
            if (lp?.nickname) targetNicknames.add(lp.nickname.trim().toLowerCase());

            const mp = players.find(x => String(x.id).trim() === cleanId);
            if (mp?.nickname) targetNicknames.add(mp.nickname.trim().toLowerCase());
          });

          players.forEach(p => {
            const pId = String(p.id).trim();
            const pNick = p.nickname.trim().toLowerCase();

            // VINCOLO FONDAMENTALE: Un giocatore non può ricevere 2 premi di posizione nello stesso torneo!
            if (awardedPlayerIdsInTournament.has(pId)) return;

            const isMatch = targetPids.has(pId) || targetNicknames.has(pNick);

            if (isMatch) {
              awardedPlayerIdsInTournament.add(pId);

              if (amount > 0) {
                statsMap[p.id].points += amount;
                statsMap[p.id].bonus_points += amount;
                statsMap[p.id].tournament_bonus_points += amount;
              }

              if (!statsMap[p.id].tournament_details) statsMap[p.id].tournament_details = [];
              let tDet = statsMap[p.id].tournament_details!.find(d => d.name === tournamentName);
              if (!tDet) {
                tDet = { name: tournamentName, points: 0, achievements: [] };
                statsMap[p.id].tournament_details!.push(tDet);
              }
              if (!tDet.achievements.includes(label)) {
                tDet.points += amount;
                tDet.achievements.push(label);
              }
            }
          });
        };

        const assignBonus = (tids: string[], amount: number, label: string, tournamentName: string) => {
          if (!tids || tids.length === 0) return;

          const targetNicknames = new Set<string>();
          const targetPids = new Set<string>();

          tids.forEach(id => {
            const cleanId = String(id).trim();
            targetPids.add(cleanId);

            const lp = linkedPlayers.find(x => String(x.id).trim() === cleanId);
            if (lp?.nickname) targetNicknames.add(lp.nickname.trim().toLowerCase());

            const mp = players.find(x => String(x.id).trim() === cleanId);
            if (mp?.nickname) targetNicknames.add(mp.nickname.trim().toLowerCase());
          });

          players.forEach(p => {
            const pId = String(p.id).trim();
            const pNick = p.nickname.trim().toLowerCase();

            const isMatch = targetPids.has(pId) || targetNicknames.has(pNick);

            if (isMatch) {
              if (amount > 0) {
                statsMap[p.id].points += amount;
                statsMap[p.id].bonus_points += amount;
                statsMap[p.id].tournament_bonus_points += amount;
              }

              if (!statsMap[p.id].tournament_details) statsMap[p.id].tournament_details = [];
              let tDet = statsMap[p.id].tournament_details!.find(d => d.name === tournamentName);
              if (!tDet) {
                tDet = { name: tournamentName, points: 0, achievements: [] };
                statsMap[p.id].tournament_details!.push(tDet);
              }
              if (!tDet.achievements.includes(label)) {
                tDet.points += amount;
                tDet.achievements.push(label);
              }
            }
          });
        };

        // Identificazione della Finale
        const finalMatch = linkedMatches.find(m =>
          m.status === 'played' && (
            m.match_phase === 'final' ||
            (m.description?.toLowerCase().includes('finale') && !m.description?.toLowerCase().includes('semi') && !m.description?.toLowerCase().includes('3°')) ||
            (m.match_phase !== 'group' && m.team_a_placeholder?.startsWith('W-I') && m.team_b_placeholder?.startsWith('W-I'))
          )
        );

        const thirdPlaceMatch = linkedMatches.find(m =>
          m.status === 'played' && (
            m.match_phase === 'third_place' ||
            m.description?.toLowerCase().includes('3°') ||
            m.description?.toLowerCase().includes('terzo')
          )
        );

        if (finalMatch) {
          const sA = Number(finalMatch.team_a_score || 0), sB = Number(finalMatch.team_b_score || 0);
          const pA = Number(finalMatch.team_a_penalties || 0), pB = Number(finalMatch.team_b_penalties || 0);
          const aWins = sA > sB || (sA === sB && pA > pB);

          const winnerName = resolveLinkedTeamName(finalMatch, aWins ? 'a' : 'b');
          const runnerUpName = resolveLinkedTeamName(finalMatch, aWins ? 'b' : 'a');

          let winnerPids = (aWins ? finalMatch.team_a_players : finalMatch.team_b_players) || [];
          let runnerUpPids = (aWins ? finalMatch.team_b_players : finalMatch.team_a_players) || [];

          assignBonusForTeam(winnerName, winnerPids, group?.tournament_win_bonus || 0, "1° Posto", tName);
          assignBonusForTeam(runnerUpName, runnerUpPids, group?.tournament_2nd_bonus || 0, "2° Posto", tName);

          if (winnerName) usedTeamsInTournament.add(winnerName.trim().toLowerCase());
          if (runnerUpName) usedTeamsInTournament.add(runnerUpName.trim().toLowerCase());
        }

        if (thirdPlaceMatch && thirdPlaceMatch.status === 'played') {
          const sA = Number(thirdPlaceMatch.team_a_score || 0), sB = Number(thirdPlaceMatch.team_b_score || 0);
          const pA = Number(thirdPlaceMatch.team_a_penalties || 0), pB = Number(thirdPlaceMatch.team_b_penalties || 0);
          const aWins = sA > sB || (sA === sB && pA > pB);

          const thirdName = resolveLinkedTeamName(thirdPlaceMatch, aWins ? 'a' : 'b');
          const fourthName = resolveLinkedTeamName(thirdPlaceMatch, aWins ? 'b' : 'a');

          let thirdPids = (aWins ? thirdPlaceMatch.team_a_players : thirdPlaceMatch.team_b_players) || [];
          let fourthPids = (aWins ? thirdPlaceMatch.team_b_players : thirdPlaceMatch.team_a_players) || [];

          if (thirdName && !usedTeamsInTournament.has(thirdName.trim().toLowerCase())) {
            assignBonusForTeam(thirdName, thirdPids, group?.tournament_3rd_bonus || 0, "3° Posto", tName);
            usedTeamsInTournament.add(thirdName.trim().toLowerCase());
          }
          if (fourthName && !usedTeamsInTournament.has(fourthName.trim().toLowerCase())) {
            assignBonusForTeam(fourthName, fourthPids, group?.tournament_4th_bonus || 0, "4° Posto", tName);
            usedTeamsInTournament.add(fourthName.trim().toLowerCase());
          }
        } else if (linkedGroupObj?.tournament_3rd_team_name?.trim() || linkedGroupObj?.tournament_4th_team_name?.trim()) {
          if (linkedGroupObj.tournament_3rd_team_name?.trim()) {
            const t3 = linkedGroupObj.tournament_3rd_team_name.trim();
            if (!usedTeamsInTournament.has(t3.toLowerCase())) {
              assignBonusForTeam(t3, [], group?.tournament_3rd_bonus || 0, "3° Posto", tName);
              usedTeamsInTournament.add(t3.toLowerCase());
            }
          }
          if (linkedGroupObj.tournament_4th_team_name?.trim()) {
            const t4 = linkedGroupObj.tournament_4th_team_name.trim();
            if (!usedTeamsInTournament.has(t4.toLowerCase())) {
              assignBonusForTeam(t4, [], group?.tournament_4th_bonus || 0, "4° Posto", tName);
              usedTeamsInTournament.add(t4.toLowerCase());
            }
          }
        } else {
           // Assegnazione automatica 3° e 4° posto per i perdenti delle semifinali
           const semiMatches = linkedMatches.filter(m =>
             m.status === 'played' && (
               m.match_phase === 'semifinal' ||
               (m.description?.toLowerCase().includes('semi') && !m.description?.toLowerCase().includes('finalissim'))
             )
           );

           const semiLoserNames: string[] = [];
           semiMatches.forEach(m => {
             const sA = Number(m.team_a_score || 0), sB = Number(m.team_b_score || 0);
             const pA = Number(m.team_a_penalties || 0), pB = Number(m.team_b_penalties || 0);
             const aWins = sA > sB || (sA === sB && pA > pB);

             const loserName = resolveLinkedTeamName(m, aWins ? 'b' : 'a');
             if (loserName && !loserName.toLowerCase().startsWith('vincitore') && !loserName.toLowerCase().startsWith('squadra')) {
               const cleanLoser = loserName.trim().toLowerCase();
               if (!usedTeamsInTournament.has(cleanLoser) && !semiLoserNames.includes(loserName)) {
                 semiLoserNames.push(loserName);
               }
             }
           });

           if (semiLoserNames.length > 0) {
             const teamStats: Record<string, any> = {};
             linkedMatches.filter(m => (!m.match_phase || m.match_phase === 'group') && m.status === 'played').forEach(m => {
               const setup = (name: string) => {
                 const clean = name.trim();
                 if (!teamStats[clean]) teamStats[clean] = { name: clean, points: 0, gf: 0, gs: 0, played: 0 };
               };
               setup(m.team_a_name); setup(m.team_b_name);
               const sA = Number(m.team_a_score || 0), sB = Number(m.team_b_score || 0);
               const nameA = m.team_a_name.trim(), nameB = m.team_b_name.trim();
               if (teamStats[nameA]) { teamStats[nameA].gf += sA; teamStats[nameA].gs += sB; teamStats[nameA].played++; }
               if (teamStats[nameB]) { teamStats[nameB].gf += sB; teamStats[nameB].gs += sA; teamStats[nameB].played++; }
               if (sA > sB) { if (teamStats[nameA]) teamStats[nameA].points += 3; }
               else if (sB > sA) { if (teamStats[nameB]) teamStats[nameB].points += 3; }
               else { if (teamStats[nameA]) teamStats[nameA].points += 1; if (teamStats[nameB]) teamStats[nameB].points += 1; }
             });

             semiLoserNames.sort((a, b) => {
               const stA = teamStats[a.trim()] || { points: 0, gf: 0, gs: 0 };
               const stB = teamStats[b.trim()] || { points: 0, gf: 0, gs: 0 };
               return (stB.points - stA.points) || ((stB.gf - stB.gs) - (stA.gf - stA.gs)) || (stB.gf - stA.gf);
             });

             if (semiLoserNames[0]) {
               assignBonusForTeam(semiLoserNames[0], [], group?.tournament_3rd_bonus || 0, "3° Posto", tName);
               usedTeamsInTournament.add(semiLoserNames[0].trim().toLowerCase());
             }
             if (semiLoserNames[1]) {
               assignBonusForTeam(semiLoserNames[1], [], group?.tournament_4th_bonus || 0, "4° Posto", tName);
               usedTeamsInTournament.add(semiLoserNames[1].trim().toLowerCase());
             }
           }
        }

        // Calcolo bonus vincitore girone
        const groupWinnerBonus = group?.tournament_group_winner_bonus || 0;
        if (groupWinnerBonus > 0) {
          // Cerchiamo info sul numero di gironi. Se non lo abbiamo in cache,
          // fetchMatches ha già caricato i match, quindi possiamo dedurre i gironi dai match stessi
          let numGironi = linkedGroupObj?.num_groups;

          if (!numGironi) {
            const maxG = Math.max(...linkedMatches.map(m => m.tournament_group || 1));
            numGironi = maxG;
          }

          for (let i = 1; i <= numGironi; i++) {
            const teamStatsMap: Record<string, any> = {};
            const gironeMatches = linkedMatches.filter(m => {
              const isGroupPhase = !m.match_phase || m.match_phase === 'group';
              const mGroup = m.tournament_group || 1;
              return isGroupPhase && Number(mGroup) === i && m.status === 'played';
            });

            if (gironeMatches.length > 0) {
              gironeMatches.forEach(m => {
                if (!teamStatsMap[m.team_a_name]) teamStatsMap[m.team_a_name] = { name: m.team_a_name, points: 0, g_for: 0, g_against: 0, players: m.team_a_players };
                if (!teamStatsMap[m.team_b_name]) teamStatsMap[m.team_b_name] = { name: m.team_b_name, points: 0, g_for: 0, g_against: 0, players: m.team_b_players };

                const sA = Number(m.team_a_score || 0), sB = Number(m.team_b_score || 0);
                teamStatsMap[m.team_a_name].g_for += sA; teamStatsMap[m.team_a_name].g_against += sB;
                teamStatsMap[m.team_b_name].g_for += sB; teamStatsMap[m.team_b_name].g_against += sA;
                if (sA > sB) teamStatsMap[m.team_a_name].points += 3;
                else if (sB > sA) teamStatsMap[m.team_b_name].points += 3;
                else { teamStatsMap[m.team_a_name].points += 1; teamStatsMap[m.team_b_name].points += 1; }
              });

              const sortedRank = Object.values(teamStatsMap).sort((a: any, b: any) => compareTournamentTeams(a, b, gironeMatches, linkedGroupObj));

              if (sortedRank.length > 0) {
                assignBonus(sortedRank[0].players, groupWinnerBonus, `Vincitore Girone ${i}`, tName);
              }
            }
          }
        }

        // Calcolo bonus Individuali (Marcatori, Assist e Portiere)
        const topScorerBonus = group?.tournament_top_scorer_bonus || 0;
        const topAssistantBonus = group?.tournament_top_assistant_bonus || 0;
        const topGoalkeeperBonus = group?.tournament_top_goalkeeper_bonus || 0;

        if (topScorerBonus > 0 || topAssistantBonus > 0 || topGoalkeeperBonus > 0) {
          const tournamentStats: Record<string, { g: number, a: number, gs: number, played: number, isGk: boolean }> = {};
          linkedMatches.filter(m => m.status === 'played').forEach(m => {
            const allPids = new Set<string>();
            (m.team_a_players || []).forEach(id => allPids.add(String(id).trim()));
            (m.team_b_players || []).forEach(id => allPids.add(String(id).trim()));
            if (m.goals) Object.keys(m.goals).forEach(id => allPids.add(String(id).trim()));
            if (m.assists) Object.keys(m.assists).forEach(id => allPids.add(String(id).trim()));

            const sA = Number(m.team_a_score || 0);
            const sB = Number(m.team_b_score || 0);

            // Identificazione portieri per le squadre
            const teamAGks = (m.team_a_players || []).map(id => String(id).trim()).filter(tid => {
              const lp = linkedPlayers.find(x => String(x.id).trim() === tid);
              const mp = players.find(x => String(x.id).trim() === tid);
              return (lp?.role === 'Portiere' || mp?.role === 'Portiere');
            });

            const teamBGks = (m.team_b_players || []).map(id => String(id).trim()).filter(tid => {
              const lp = linkedPlayers.find(x => String(x.id).trim() === tid);
              const mp = players.find(x => String(x.id).trim() === tid);
              return (lp?.role === 'Portiere' || mp?.role === 'Portiere');
            });

            allPids.forEach(tid => {
              if (!tournamentStats[tid]) {
                const lp = linkedPlayers.find(x => String(x.id).trim() === tid);
                const mp = players.find(x => String(x.id).trim() === tid);
                const isGk = (lp?.role === 'Portiere' || mp?.role === 'Portiere');
                tournamentStats[tid] = { g: 0, a: 0, gs: 0, played: 0, isGk };
              }

              const pG = Number(m.goals?.[tid] || Object.entries(m.goals || {}).find(([k]) => String(k).trim() === tid)?.[1] || 0);
              const pA = Number(m.assists?.[tid] || Object.entries(m.assists || {}).find(([k]) => String(k).trim() === tid)?.[1] || 0);
              tournamentStats[tid].g += pG;
              tournamentStats[tid].a += pA;

              // Rilevamento gol subiti per portiere
              const inTeamA = (m.team_a_players || []).some(id => String(id).trim() === tid);
              const inTeamB = (m.team_b_players || []).some(id => String(id).trim() === tid);

              if (inTeamA) {
                if (teamAGks.length === 0 || teamAGks.includes(tid)) {
                  tournamentStats[tid].gs += sB;
                  tournamentStats[tid].played += 1;
                }
              } else if (inTeamB) {
                if (teamBGks.length === 0 || teamBGks.includes(tid)) {
                  tournamentStats[tid].gs += sA;
                  tournamentStats[tid].played += 1;
                }
              }
            });
          });

          const statsArray = Object.entries(tournamentStats);
          if (statsArray.length > 0) {
            if (topScorerBonus > 0) {
              const maxG = Math.max(...statsArray.map(([, s]) => s.g));
              if (maxG > 0) {
                const topPids = statsArray.filter(([, s]) => s.g === maxG).map(([tid]) => tid);
                assignBonus(topPids, topScorerBonus, "Capocannoniere", tName);
              }
            }
            if (topAssistantBonus > 0) {
              const maxA = Math.max(...statsArray.map(([, s]) => s.a));
              if (maxA > 0) {
                const topPids = statsArray.filter(([, s]) => s.a === maxA).map(([tid]) => tid);
                assignBonus(topPids, topAssistantBonus, "Miglior Assistman", tName);
              }
            }
            if (topGoalkeeperBonus > 0) {
              const eligible = statsArray.filter(([, s]) => s.played > 0);
              const gksOnly = eligible.filter(([, s]) => s.isGk);
              const candidates = gksOnly.length > 0 ? gksOnly : eligible;

              if (candidates.length > 0) {
                const minGS = Math.min(...candidates.map(([, s]) => s.gs));
                const topGkPids = candidates.filter(([, s]) => s.gs === minGS).map(([tid]) => tid);
                assignBonus(topGkPids, topGoalkeeperBonus, "Miglior Portiere", tName);
              }
            }
          }
        }

        // Per ogni giocatore del gruppo master che ha giocato almeno un match in questo torneo, incrementiamo il contatore tornei

        players.forEach(p => {
          const pNick = p.nickname.toLowerCase().trim();
          const playedInTournament = linkedMatches.some(m => {
            const tournamentPlayersInMatch = [...m.team_a_players, ...m.team_b_players];
            return tournamentPlayersInMatch.some(tid => {
              const lp = linkedPlayers.find(lx => String(lx.id).trim() === String(tid).trim());
              return lp?.nickname.toLowerCase().trim() === pNick;
            });
          });
          if (playedInTournament) statsMap[p.id].tournament_count++;
        });
      } catch (e) {
        console.warn(`Impossibile caricare match dal torneo collegato ${linkedId}:`, e);
      }
    }
  }

  allMatches
    .filter(m => m.status === 'played' || m.status === undefined)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .forEach(m => {
    try {
      const sA = Number(m.team_a_score || 0), sB = Number(m.team_b_score || 0), isD = sA === sB, aW = sA > sB;
      const getPlayerStrInMatch = (rawPid: any) => {
        const pidStr = String(typeof rawPid === 'object' ? (rawPid.id || rawPid.player_id || '') : rawPid).trim();
        const override = (m as any).player_overrides?.[pidStr]?.strength;
        if (override !== undefined && override !== null && !isNaN(Number(override))) {
          return Number(override);
        }
        const p = players.find(x => String(x.id).trim() === pidStr);
        return p ? Number(p.strength) : 5;
      };

      const teamAPlayers = m.team_a_players || [];
      const teamBPlayers = m.team_b_players || [];

      const totalStrA = Number(teamAPlayers.reduce((sum: number, rawPid: any) => sum + getPlayerStrInMatch(rawPid), 0).toFixed(1));
      const totalStrB = Number(teamBPlayers.reduce((sum: number, rawPid: any) => sum + getPlayerStrInMatch(rawPid), 0).toFixed(1));

      const proc = (pids: any[], s: number, os: number, win: boolean, cs: boolean, opponentTeamStr: number) => {
        if (!pids || !Array.isArray(pids)) return;

        const isLinked = (m as any).is_linked;
        const matchWeight = isLinked ? ((m as any).weight || 1) : 1;
        const tournamentPlayers: Player[] = (m as any)._tournamentPlayers || [];

        pids.forEach(rawPid => {
          const tournamentId = String(typeof rawPid === 'object' ? (rawPid.id || rawPid.player_id || '') : rawPid).trim();
          let pid = tournamentId;

          // SE IL MATCH È DI UN TORNEO COLLEGATO
          if (isLinked) {
            // 1. Cerchiamo se esiste l'ID identico nel master (soluzione ideale)
            if (!statsMap[pid]) {
              // 2. Se l'ID è diverso (vecchi import), cerchiamo per Nickname
              const lp = tournamentPlayers.find(x => String(x.id).trim() === tournamentId);
              const nicknameToMatch = (lp ? lp.nickname : (typeof rawPid === 'object' ? rawPid.nickname : rawPid)) || '';

              const masterPlayer = players.find(p =>
                p.nickname.toLowerCase().trim() === String(nicknameToMatch).toLowerCase().trim()
              );

              if (masterPlayer) pid = String(masterPlayer.id).trim();
              else return; // Giocatore non nel master, ignora
            }
          }

          const ps = statsMap[pid] as any;
          if (!ps) return; // FIX: Protezione contro crash classifica vuota

          ps.goals_done += s; ps.goals_suffered += os;

          if (!isLinked) {
            // ASSEGNAZIONE PUNTI E TREND: Solo per match di campionato
            ps.played += matchWeight;
            ps.total_opponent_strength = (ps.total_opponent_strength || 0) + opponentTeamStr;
            if (isD) {
              ps.drawn++;
              ps.points += Number(group?.points_draw ?? 1);
              ps.last_trend = 'D';
            } else if (win) {
              ps.won++;
              ps.points += Number(group?.points_win ?? 3);
              ps.last_trend = 'W';
            } else {
              ps.lost++;
              ps.last_trend = 'L';
            }
          }

          // Cerchiamo i goal/assist usando l'ID ORIGINALE del giocatore NEL MATCH
          const pG = Number(m.goals?.[tournamentId] || Object.entries(m.goals || {}).find(([k]) => String(k).trim() === tournamentId)?.[1] || 0);
          const pA = Number(m.assists?.[tournamentId] || Object.entries(m.assists || {}).find(([k]) => String(k).trim() === tournamentId)?.[1] || 0);

          ps.individual_goals += pG;
          ps.individual_assists += pA;

          // Bonus e Statistiche Bonus: solo per match di campionato (altrimenti i punti PT salgono troppo)
          // Verifichiamo anche che il gruppo corrente sia effettivamente un campionato
          const isChampionship = group?.group_type === 'championship' || !group?.group_type;

          if (!isLinked && isChampionship) {
            if (cs && !m.exclude_def_bonus) ps.clean_sheets++;

            let matchBonus = 0;

            let personalBonus = 0;
            if (group?.use_bonus && pG >= (group.bonus_goals_threshold || 2) && pA >= (group.bonus_assists_threshold || 2)) {
              personalBonuses[pid]++;
              ps.personal_bonus_count++;
              if (!group?.use_balance_bonus) matchBonus++;
            }

            let defenseBonus = 0;
            const roleIsExcluded = Array.isArray(group?.gk_bonus_excluded_roles) && group.gk_bonus_excluded_roles.includes(ps.role);

            // Il bonus viene dato se lo switch è acceso E il ruolo NON è nella lista degli esclusi
            if (group?.use_gk_bonus && !roleIsExcluded && os < (group.gk_bonus_threshold || 5) && !m.exclude_def_bonus) {
              defenseBonus = 1;
              defenseBonuses[pid]++;
              ps.defense_bonus_count++;
              if (!group?.use_balance_bonus) matchBonus++;
            }


            if (group?.use_clean_sheet_bonus && cs && !m.exclude_def_bonus) matchBonus++;

            ps.points += matchBonus;
            ps.bonus_points += matchBonus;

          }

        });
      };
      proc(m.team_a_players, sA, sB, aW, sB === 0, totalStrB);
      proc(m.team_b_players, sB, sA, !aW && !isD, sA === 0, totalStrA);
    } catch (err) {
      console.warn("Errore processamento match:", err);
    }
  });

  // Calcolo finale Incisività, Divisore Carriera e Media Difficoltà Avversari:
  // Divisore = Partite Campionato + (Numero Tornei * Peso)
  const tournamentWeight = group?.tournament_match_weight || 1;
  Object.values(statsMap).forEach((ps: any) => {
    ps.career_divisor = ps.played + (ps.tournament_count * tournamentWeight);
    ps.incisivity = Number(((ps.individual_goals + ps.individual_assists) / (ps.career_divisor || 1)).toFixed(2));
    ps.avg_opponent_strength = ps.played > 0 ? Number(((ps.total_opponent_strength || 0) / ps.played).toFixed(1)) : 0;
  });

  const compareStats = (a: PlayerStats, b: PlayerStats, criterion: string | undefined) => {
    if (!criterion) return 0;
    switch (criterion) {
      case 'ratio':
        const rA = a.points / (a.played || 1);
        const rB = b.points / (b.played || 1);
        return rB - rA;
      case 'played':
        return b.played - a.played;
      case 'goals':
        return b.individual_goals - a.individual_goals;
      case 'assists':
        return b.individual_assists - a.individual_assists;
      case 'bonus':
        return b.bonus_points - a.bonus_points;
      case 'incisivity':
        return b.incisivity - a.incisivity;
      default:
        return 0;
    }
  };

  if (group?.use_balance_bonus) {
    Object.keys(statsMap).forEach(pid => {
      const finalB = Math.max(personalBonuses[pid] || 0, defenseBonuses[pid] || 0);
      statsMap[pid].points += finalB;
      statsMap[pid].bonus_points += finalB;
    });
  }

  return Object.values(statsMap).sort((a, b) => {

    if (b.points !== a.points) return b.points - a.points;

    const res1 = compareStats(a, b, group?.tie_breaker_1 || 'ratio');
    if (res1 !== 0) return res1;

    const res2 = compareStats(a, b, group?.tie_breaker_2 || 'incisivity');
    if (res2 !== 0) return res2;

    // Fallback finale: Differenza Reti
    return (b.goals_done - b.goals_suffered) - (a.goals_done - a.goals_suffered);
  });
};

const evaluateTournamentTieBreaker = (a: any, b: any, criterion: string, matches: Match[], group: Group | null) => {
  switch (criterion) {
    case 'h2h': {
      const h2hMatches = matches.filter(m =>
        (m.status === 'played' || m.status === undefined) &&
        ((m.team_a_name === a.name && m.team_b_name === b.name) ||
         (m.team_a_name === b.name && m.team_b_name === a.name))
      );
      let aPts = 0, bPts = 0;
      h2hMatches.forEach(m => {
        const sA = Number(m.team_a_score || 0);
        const sB = Number(m.team_b_score || 0);
        if (m.team_a_name === a.name) {
          if (sA > sB) aPts += (group?.points_win ?? 3);
          else if (sA < sB) bPts += (group?.points_win ?? 3);
          else { aPts += (group?.points_draw ?? 1); bPts += (group?.points_draw ?? 1); }
        } else {
          if (sA > sB) bPts += (group?.points_win ?? 3);
          else if (sA < sB) aPts += (group?.points_win ?? 3);
          else { aPts += (group?.points_draw ?? 1); bPts += (group?.points_draw ?? 1); }
        }
      });
      if (aPts !== bPts) return bPts - aPts;

      let aH2hDg = 0, bH2hDg = 0;
      h2hMatches.forEach(m => {
        const sA = Number(m.team_a_score || 0);
        const sB = Number(m.team_b_score || 0);
        if (m.team_a_name === a.name) {
          aH2hDg += (sA - sB);
          bH2hDg += (sB - sA);
        } else {
          bH2hDg += (sA - sB);
          aH2hDg += (sB - sA);
        }
      });
      if (aH2hDg !== bH2hDg) return bH2hDg - aH2hDg;
      return 0;
    }
    case 'dg': {
      const dgA = (a.g_for || 0) - (a.g_against || 0);
      const dgB = (b.g_for || 0) - (b.g_against || 0);
      return dgB - dgA;
    }
    case 'gf': {
      return (b.g_for || 0) - (a.g_for || 0);
    }
    case 'gs': {
      return (a.g_against || 0) - (b.g_against || 0); // Meno goal subiti
    }
    case 'won': {
      return (b.won || 0) - (a.won || 0);
    }
    default:
      return 0;
  }
};

export const compareTournamentTeams = (a: any, b: any, matches: Match[] = [], group: Group | null = null) => {
  if (b.points !== a.points) return b.points - a.points;

  const t1 = group?.tournament_tie_breaker_1 || 'h2h';
  const t2 = group?.tournament_tie_breaker_2 || 'dg';

  const res1 = evaluateTournamentTieBreaker(a, b, t1, matches, group);
  if (res1 !== 0) return res1;

  const res2 = evaluateTournamentTieBreaker(a, b, t2, matches, group);
  if (res2 !== 0) return res2;

  const fallbacks = ['h2h', 'dg', 'gf', 'gs', 'won'];
  for (const fb of fallbacks) {
    if (fb !== t1 && fb !== t2) {
      const resFb = evaluateTournamentTieBreaker(a, b, fb, matches, group);
      if (resFb !== 0) return resFb;
    }
  }

  return (a.name || '').localeCompare(b.name || '');
};

export const createFullBackup = async (groupId: string): Promise<string> => {
  const groups = await fetchGroups();
  const group = groups.find(g => g.id === groupId);
  if (!group) throw new Error('Gruppo non trovato');
  const players = await fetchPlayers({ group_id: groupId });
  const matches = await fetchMatches(groupId);
  return JSON.stringify({ group, players, matches, version: '1.0', timestamp: new Date().toISOString() }, null, 2);
};

export const restoreFullBackup = async (groupId: string, jsonString: string): Promise<void> => {
  const backup = JSON.parse(jsonString);
  if (!backup.group || !backup.players || !backup.matches) throw new Error('Backup non valido');
  const groups = await fetchGroups();
  const group = groups.find(g => g.id === groupId);
  if (!group) throw new Error('Gruppo non trovato');

  if (group.storage_type === 'local') {
    await AsyncStorage.setItem(`players_${groupId}`, JSON.stringify(backup.players));
    await persistLocalMatches(groupId, backup.matches);
  } else {
    // 1. Pulizia Cloud
    await supabase.from('players').delete().eq('group_id', groupId);
    await supabase.from('matches').delete().eq('group_id', groupId);

    // 2. Ripristino Giocatori con mappatura ID
    const idMap: Record<string, string> = {};
    if (backup.players.length > 0) {
      const playersToInsert = backup.players.map((p: any) => ({
        nickname: p.nickname,
        name: p.name,
        surname: p.surname,
        date_of_birth: p.date_of_birth,
        role: p.role,
        strength: p.strength,
        group_id: groupId
      }));

      const { data: newPlayers, error: pError } = await supabase.from('players').insert(playersToInsert).select();
      if (pError) throw pError;

      // Crea mappa: vecchio_nickname -> nuovo_id (usiamo nickname come ancora di salvezza se l'id cambia)
      // O meglio: se il backup ha gli ID, mappiamo quelli
      if (newPlayers) {
        newPlayers.forEach((np: any) => {
          const oldP = backup.players.find((op: any) => op.nickname === np.nickname);
          if (oldP) idMap[oldP.id] = np.id;
        });
      }
    }

    // 3. Ripristino Partite con ID aggiornati
    if (backup.matches.length > 0) {
      const matchesToInsert = backup.matches.map((m: any) => {
        const mapPlayerId = (oldId: string) => idMap[oldId] || oldId;

        // Mappa i giocatori nelle squadre
        const team_a = (m.team_a_players || []).map(mapPlayerId);
        const team_b = (m.team_b_players || []).map(mapPlayerId);

        // Mappa i marcatori e assist
        const goals: Record<string, number> = {};
        if (m.goals) Object.entries(m.goals).forEach(([oid, val]) => { goals[mapPlayerId(oid)] = val as number; });

        const assists: Record<string, number> = {};
        if (m.assists) Object.entries(m.assists).forEach(([oid, val]) => { assists[mapPlayerId(oid)] = val as number; });

        return {
          group_id: groupId,
          date: m.date,
          team_a_players: team_a,
          team_b_players: team_b,
          team_a_score: m.team_a_score || 0,
          team_b_score: m.team_b_score || 0,
          team_a_name: m.team_a_name,
          team_b_name: m.team_b_name,
          team_a_color: m.team_a_color || 'Bianca',
          team_b_color: m.team_b_color || 'Rossa',
          team_a_own_goals: m.team_a_own_goals || 0,
          team_b_own_goals: m.team_b_own_goals || 0,
          goals,
          assists,
          description: m.description || '',
          location: m.location || '',
          status: m.status || 'played',
          match_phase: m.match_phase || 'group',
          tournament_group: m.tournament_group || 0,
          team_a_penalties: m.team_a_penalties || 0,
          team_b_penalties: m.team_b_penalties || 0,
          team_a_placeholder: m.team_a_placeholder || '',
          team_b_placeholder: m.team_b_placeholder || ''
        };
      });

      const { error: mError } = await supabase.from('matches').insert(matchesToInsert);
      if (mError) throw mError;
    }
    await syncCloudData(groupId);
  }
};

export const JERSEY_COLORS = [
  { value: 'Bianca', hex: '#FFFFFF' },
  { value: 'Rossa', hex: '#FF3B30' },
  { value: 'Blu', hex: '#007AFF' },
  { value: 'Verde', hex: '#34C759' },
  { value: 'Gialla', hex: '#FFD60A' },
  { value: 'Arancione', hex: '#FF9500' },
  { value: 'Azzurra', hex: '#5AC8FA' },
  { value: 'Viola', hex: '#5856D6' },
  { value: 'Marrone', hex: '#A2845E' },
  { value: 'Nera', hex: '#1C1C1E' }
];
export const ROLE_COLORS: Record<string, string> = { 'Attaccante': '#FF3B30', 'Mediana': '#34C759', 'Difensore': '#007AFF', 'Portiere': '#FF9500', 'Preferiti': '#FF2D55' };
export const ROLES = ['Portiere', 'Difensore', 'Mediana', 'Attaccante'];
export const STRENGTH_VALUES = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
export interface TeamResult {
  team_a: Player[];
  team_b: Player[];
  team_a_total_strength: number;
  team_b_total_strength: number;
  team_a_avg_age: number;
  team_b_avg_age: number;
  team_a_name: string;
  team_b_name: string;
  team_a_color: string;
  team_b_color: string;
  team_a_logo?: string;
  team_b_logo?: string;
  match_location?: string;
  description?: string;
  teams?: any[]; // Per supporto futuro torneo
}

export const generateTeams = async (
  playerIds: string[],
  matchType: number,
  groupId: string,
  numTeams: number = 2,
  previousTeamAIds?: string[],
  modifiedPlayers?: Player[],
  captainIds?: string[]
): Promise<TeamResult> => {
  const players = await fetchPlayers({ group_id: groupId });

  // Applichiamo le modifiche temporanee ai giocatori selezionati
  const selected = players.filter(p => playerIds.includes(p.id)).map(p => {
    const modified = modifiedPlayers?.find(mp => mp.id === p.id);
    return modified ? { ...p, role: modified.role, strength: modified.strength } : p;
  });

  const validCaptainIds = captainIds || [];

  // Per N squadre (Torneo o Campionato Multipartita)
  if (numTeams > 2) {
    let numG = 1;
    try {
      const groups = await fetchGroups();
      numG = groups.find(g => g.id === groupId)?.num_groups || 1;
    } catch (e) {
      console.warn("fetchGroups fallback in generateTeams", e);
    }

    let bestTournamentResult: any = null;
    const iterations = 1000;

    const captainsList: (Player | undefined)[] = validCaptainIds.map(id => selected.find(p => p.id === id));

    for (let i = 0; i < iterations; i++) {
      const teams: Player[][] = Array.from({ length: numTeams }, () => []);
      const teamStrengths: number[] = Array.from({ length: numTeams }, () => 0);

      // Pre-assegniamo esattamente 1 Capitano per squadra! Nessun capitano può stare nella stessa squadra.
      captainsList.forEach((cap, idx) => {
        if (cap && idx < numTeams) {
          teams[idx].push(cap);
          teamStrengths[idx] += cap.strength;
        }
      });

      const pool = selected.filter(p => !validCaptainIds.includes(p.id));
      const remaining: Player[] = [];

      // 1. Distribuzione per Ruoli (Garantisce varietà e vincolo portieri e capitani)
      ROLES.forEach(role => {
        const inRole = pool.filter(p => p.role === role).sort(() => Math.random() - 0.5);

        // Mischiamo l'ordine delle squadre per ogni ruolo per una distribuzione equa
        const teamIndices = Array.from({ length: numTeams }, (_, i) => i).sort(() => Math.random() - 0.5);

        inRole.forEach((p, idxInRole) => {
          let targetIdx = -1;
          for (let j = 0; j < numTeams; j++) {
            const teamCandidateIdx = teamIndices[(idxInRole + j) % numTeams];
            if (teams[teamCandidateIdx].length < matchType) {
              if (p.role === 'Portiere' && teams[teamCandidateIdx].some(tp => tp.role === 'Portiere')) continue;
              targetIdx = teamCandidateIdx;
              break;
            }
          }
          if (targetIdx !== -1) {
            teams[targetIdx].push(p);
            teamStrengths[targetIdx] += p.strength;
          } else {
            remaining.push(p);
          }
        });
      });

      // 2. Distribuzione dei Rimanenti (Greedy Bilanciato)
      remaining.sort((a, b) => b.strength - a.strength).forEach(p => {
        let targetIdx = -1;
        let minS = Infinity;

        for (let j = 0; j < numTeams; j++) {
          if (teams[j].length < matchType) {
            // Vincolo Portiere: Assolutamente non 2 per squadra
            if (p.role === 'Portiere' && teams[j].some(tp => tp.role === 'Portiere')) continue;

            if (teamStrengths[j] < minS) {
              minS = teamStrengths[j];
              targetIdx = j;
            }
          }
        }

        if (targetIdx !== -1) {
          teams[targetIdx].push(p);
          teamStrengths[targetIdx] += p.strength;
        } else {
          let fallbackIdx = -1;
          let minFallbackS = Infinity;
          for (let j = 0; j < numTeams; j++) {
            if (teams[j].length < matchType) {
              if (teamStrengths[j] < minFallbackS) {
                minFallbackS = teamStrengths[j];
                fallbackIdx = j;
              }
            }
          }
          if (fallbackIdx !== -1) {
            teams[fallbackIdx].push(p);
            teamStrengths[fallbackIdx] += p.strength;
          }
        }
      });

      const maxS = Math.max(...teamStrengths);
      const minS = Math.min(...teamStrengths);
      const diff = maxS - minS;

      if (!bestTournamentResult || diff < bestTournamentResult.diff) {
        bestTournamentResult = { teams, teamStrengths, diff };
        if (diff <= 0.3) break;
      }
    }

    if (!bestTournamentResult) {
      const fallbackTeams: Player[][] = Array.from({ length: numTeams }, () => []);
      const fallbackStrengths: number[] = Array.from({ length: numTeams }, () => 0);
      selected.forEach((p, idx) => {
        const teamIdx = idx % numTeams;
        fallbackTeams[teamIdx].push(p);
        fallbackStrengths[teamIdx] += p.strength;
      });
      bestTournamentResult = { teams: fallbackTeams, teamStrengths: fallbackStrengths, diff: 0 };
    }

    const roleOrder: Record<string, number> = { 'Portiere': 1, 'Difensore': 2, 'Mediana': 3, 'Attaccante': 4 };
    const sortPlayers = (list: Player[]) => [...list].sort((a, b) => (roleOrder[a.role] || 99) - (roleOrder[b.role] || 99) || b.strength - a.strength);

    const avgAge = (t: Player[]) => t.length ? Number((t.reduce((acc, p) => acc + p.age, 0) / t.length).toFixed(1)) : 0;

    const finalTeams = bestTournamentResult.teams.map((t: Player[], idx: number) => ({
      players: sortPlayers(t),
      name: `Squadra ${String.fromCharCode(65 + idx)}`, // Squadra A, B, C...
      color: JERSEY_COLORS[idx % JERSEY_COLORS.length].value,
      total_strength: Number(bestTournamentResult.teamStrengths[idx].toFixed(1)),
      avg_age: avgAge(t),
      key: String.fromCharCode(97 + idx) // a, b, c...
    }));

    const teamsPerGroup = Math.ceil(finalTeams.length / numG);

    const teamsWithGroups = finalTeams.map((t: any, idx: number) => ({
      ...t,
      assigned_group: Math.floor(idx / teamsPerGroup) + 1
    }));

    return {
      team_a: teamsWithGroups[0].players,
      team_b: teamsWithGroups[1].players,
      team_a_total_strength: teamsWithGroups[0].total_strength,
      team_b_total_strength: teamsWithGroups[1].total_strength,
      team_a_avg_age: teamsWithGroups[0].avg_age,
      team_b_avg_age: teamsWithGroups[1].avg_age,
      team_a_name: teamsWithGroups[0].name,
      team_b_name: teamsWithGroups[1].name,
      team_a_color: teamsWithGroups[0].color,
      team_b_color: teamsWithGroups[1].color,
      teams: teamsWithGroups
    };
  }

  // Logica classica per 2 squadre (Campionato)
  let bestResult: { tA: Player[], tB: Player[], sA: number, sB: number, diff: number, score: number } | null = null;

  const captainA = selected.find(p => p.id === validCaptainIds[0]);
  const captainB = selected.find(p => p.id === validCaptainIds[1]);

  const iterations = 800;
  for (let i = 0; i < iterations; i++) {
    const teamA: Player[] = [], teamB: Player[] = [];
    let sA = 0, sB = 0;

    if (captainA) { teamA.push(captainA); sA += captainA.strength; }
    if (captainB) { teamB.push(captainB); sB += captainB.strength; }

    const pool = selected.filter(p => !validCaptainIds.includes(p.id));
    const remaining: Player[] = [];

    ROLES.forEach(role => {
      const inRole = pool.filter(p => p.role === role).sort(() => Math.random() - 0.5);

      while (inRole.length >= 2) {
        const p1 = inRole.pop()!;
        const p2 = inRole.pop()!;

        const targetA = teamA.length < teamB.length || (teamA.length === teamB.length && sA <= sB);

        if (targetA) {
          teamA.push(p1); sA += p1.strength;
          teamB.push(p2); sB += p2.strength;
        } else {
          teamB.push(p1); sB += p1.strength;
          teamA.push(p2); sA += p2.strength;
        }
      }

      if (inRole.length === 1) remaining.push(inRole[0]);
    });

    remaining.sort((a, b) => b.strength - a.strength).forEach(p => {
      const targetA = teamA.length < teamB.length || (teamA.length === teamB.length && sA <= sB);

      if (targetA) {
        teamA.push(p); sA += p.strength;
      } else {
        teamB.push(p); sB += p.strength;
      }
    });

    const diff = Math.abs(sA - sB);

    // 3. Penalità Identità (Scoraggia la generazione di squadre uguali alle precedenti)
    let identityPenalty = 0;
    if (previousTeamAIds && previousTeamAIds.length > 0) {
      const currentAIds = teamA.map(p => p.id);
      const intersection = currentAIds.filter(id => previousTeamAIds.includes(id));
      if (intersection.length >= teamA.length - 1) {
        identityPenalty = 10; // Malus pesante per evitare ripetizioni
      }
    }

    const totalScore = diff + identityPenalty;

    if (!bestResult || totalScore < bestResult.score) {
      bestResult = { tA: teamA, tB: teamB, sA, sB, diff, score: totalScore };
      if (totalScore <= 0.2) break; // Ottimo risultato trovato
    }
  }

  const { tA, tB, sA, sB } = bestResult!;

  // Ordinamento finale dei giocatori per ruolo e forza
  const roleOrder: Record<string, number> = { 'Portiere': 1, 'Difensore': 2, 'Mediana': 3, 'Attaccante': 4 };
  const sortPlayers = (list: Player[]) => [...list].sort((a, b) => {
    if (roleOrder[a.role] !== roleOrder[b.role]) {
      return (roleOrder[a.role] || 99) - (roleOrder[b.role] || 99);
    }
    return b.strength - a.strength;
  });

  const finalTeamA = sortPlayers(tA);
  const finalTeamB = sortPlayers(tB);

  const avgAge = (t: Player[]) => t.length ? Number((t.reduce((acc, p) => acc + p.age, 0) / t.length).toFixed(1)) : 0;

  return {
    team_a: finalTeamA,
    team_b: finalTeamB,
    team_a_total_strength: Number(sA.toFixed(1)),
    team_b_total_strength: Number(sB.toFixed(1)),
    team_a_avg_age: avgAge(finalTeamA),
    team_b_avg_age: avgAge(finalTeamB),
    team_a_name: 'Squadra A',
    team_b_name: 'Squadra B',
    team_a_color: 'Bianca',
    team_b_color: 'Rossa'
  };
};

export const importPlayersExcel = async (groupId: string, data: any[]) => {
  let currentPlayers = await fetchPlayers({ group_id: groupId });

  for (const p of data) {
    const n: any = {};
    Object.keys(p).forEach(k => n[k.toLowerCase().trim()] = p[k]);

    const nick = n['nickname'] || n['nick'] || '';
    if (!nick) continue;

    const existingPlayer = currentPlayers.find(ep => ep.nickname.toLowerCase().trim() === nick.toLowerCase().trim());

    try {
      await savePlayer({
        id: existingPlayer?.id,
        nickname: nick,
        name: n['nome'] || n['name'] || '',
        surname: n['cognome'] || n['surname'] || '',
        date_of_birth: n['data di nascita'] || n['data_nascita'] || n['dob'] || '',
        role: n['ruolo'] || n['role'] || 'Attaccante',
        strength: parseFloat(n['forza'] || n['strength'] || '5') || 5,
        group_id: groupId
      });
    } catch (e) {
      console.warn("Salto giocatore duplicato durante import:", nick);
    }

    // Aggiorniamo la lista locale per evitare duplicati se lo stesso nickname è presente più volte nel file
    currentPlayers = await fetchPlayers({ group_id: groupId });
  }
};

export const exportPlayersExcel = async (groupId: string) => {
  const players = await fetchPlayers({ group_id: groupId });
  return players.map(p => ({
    Nickname: p.nickname,
    Nome: p.name || '',
    Cognome: p.surname || '',
    'Data di Nascita': p.date_of_birth || '',
    Ruolo: p.role,
    Forza: p.strength
  }));
};

export const generateTournamentSchedule = async (teams: any[], groupId: string, numGroups: number = 1, location?: string, startDate?: Date) => {
  const safeGroupId = String(groupId).trim();
  const safeNumGroups = Math.max(1, Number(numGroups) || 1);
  const generatedMatches: any[] = [];
  const baseDate = startDate instanceof Date && !isNaN(startDate.getTime()) ? startDate : new Date();

  const createRoundRobin = (groupTeams: any[], gNum: number) => {
    const n = groupTeams.length;
    if (n < 2) return;

    const teamsList = [...groupTeams];
    const isOdd = n % 2 !== 0;
    if (isOdd) teamsList.push(null); // Bye team

    const numTeams = teamsList.length;
    const numRounds = numTeams - 1;
    const matchesPerRound = numTeams / 2;

    for (let round = 0; round < numRounds; round++) {
      for (let match = 0; round < numRounds && match < matchesPerRound; match++) {
        const home = (round + match) % (numTeams - 1);
        const away = (numTeams - 1 - match + round) % (numTeams - 1);

        // La prima squadra è fissa alla fine della lista per il circle method
        const t1 = match === 0 ? teamsList[numTeams - 1] : teamsList[home];
        const t2 = teamsList[away];

        if (t1 && t2) {
          generatedMatches.push({
            group_id: safeGroupId,
            // Aggiungiamo 20 min tra le giornate e 1 min tra i match della stessa giornata
            date: new Date(baseDate.getTime() + (round * 20 + match) * 60000).toISOString(),
            team_a_players: (t1.players || []).map((p: any) => p.id),
            team_b_players: (t2.players || []).map((p: any) => p.id),
            team_a_score: 0,
            team_b_score: 0,
            team_a_name: t1.name,
            team_b_name: t2.name,
            team_a_color: t1.color,
            team_b_color: t2.color,
            team_a_logo: t1.logo,
            team_b_logo: t2.logo,
            team_a_own_goals: 0,
            team_b_own_goals: 0,
            goals: {},
            assists: {},
            description: `G${round + 1} - ${t1.name} vs ${t2.name}`,
            location: location || '',
            status: 'scheduled',
            match_phase: 'group',
            tournament_group: gNum
          });
        }
      }
    }
  };

  if (safeNumGroups === 1) {
    createRoundRobin(teams, 1);
  } else {
    const hasManualGroups = teams.some(t => t.assigned_group !== undefined && t.assigned_group !== null);

    if (hasManualGroups) {
      for (let g = 1; g <= safeNumGroups; g++) {
        const groupTeams = teams.filter(t => Number(t.assigned_group || 1) === g);
        createRoundRobin(groupTeams, g);
      }
    } else {
      const teamsPerGroup = Math.ceil(teams.length / safeNumGroups);
      for (let g = 0; g < safeNumGroups; g++) {
        const groupTeams = teams.slice(g * teamsPerGroup, (g + 1) * teamsPerGroup);
        createRoundRobin(groupTeams, g + 1);
      }
    }
  }

  if (generatedMatches.length === 0) {
    throw new Error('Impossibile generare il calendario: verifica che ogni girone abbia almeno 2 squadre.');
  }

  // 1. Pulizia preventiva delle partite della fase a gironi (solo dopo aver verificato che ci siano nuovi match)
  const groups = await fetchGroups();
  const group = groups.find(g => String(g.id).trim() === safeGroupId);
  const existingMatches = await fetchMatches(safeGroupId);
  const nonGroupMatches = existingMatches.filter(m => m.match_phase !== 'group' && m.match_phase !== undefined);

  if (group?.storage_type === 'cloud') {
    await setNeedsSync(safeGroupId);
    await supabase.from('matches').delete().eq('group_id', safeGroupId).eq('match_phase', 'group');
  }

  // Prepara i match generati assegnando ad ognuno un ID univoco locale
  const matchesToInsert = generatedMatches.map(m => ({
    ...m,
    id: `local_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`
  }));

  let finalMatches: Match[] = [...matchesToInsert, ...nonGroupMatches];
  await persistLocalMatches(safeGroupId, finalMatches);

  // Se il gruppo è in Cloud, inseriamo tutti i match generati su Supabase lasciando generare gli UUID al DB
  if (group?.storage_type === 'cloud') {
    await setNeedsSync(safeGroupId);
    const cloudRecords = matchesToInsert.map(m => ({
      group_id: safeGroupId,
      team_a_players: m.team_a_players,
      team_b_players: m.team_b_players,
      team_a_score: 0,
      team_b_score: 0,
      team_a_name: m.team_a_name,
      team_b_name: m.team_b_name,
      date: m.date,
      goals: {},
      assists: {},
      team_a_own_goals: 0,
      team_b_own_goals: 0,
      description: m.description,
      team_a_color: m.team_a_color || 'Bianca',
      team_b_color: m.team_b_color || 'Rossa',
      location: m.location || '',
      status: 'scheduled',
      match_phase: 'group',
      tournament_group: m.tournament_group || 1,
      team_a_penalties: 0,
      team_b_penalties: 0,
      team_a_placeholder: '',
      team_b_placeholder: '',
      exclude_def_bonus: false
    }));

    try {
      let res = await supabase.from('matches').insert(cloudRecords).select();
      if (res.error && res.error.message.includes('column') && res.error.message.includes('does not exist')) {
        const fallbackRecords = cloudRecords.map(({ team_a_penalties, team_b_penalties, exclude_def_bonus, ...rest }) => rest);
        res = await supabase.from('matches').insert(fallbackRecords).select();
      }
      if (!res.error && res.data && res.data.length > 0) {
        const syncedGroupMatches = res.data.map((row: any, idx: number) => ({
          ...matchesToInsert[idx],
          ...row
        }));
        finalMatches = [...syncedGroupMatches, ...nonGroupMatches];
        await persistLocalMatches(safeGroupId, finalMatches);
      } else if (res.error) {
        console.warn("Supabase batch insert error during schedule generation:", res.error.message);
      }
    } catch (e) {
      console.error("Cloud tournament schedule save error:", e);
    }
  }
};

export const scheduleBirthdayNotifications = async () => {
  try {
    if (Platform.OS === 'web') return;

    // 1. Controlla e richiedi i permessi notifiche (POST_NOTIFICATIONS su Android 13+ e iOS)
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn("Notification permissions not granted:", finalStatus);
      return;
    }

    // Configura il canale per Android (Fondamentale per la visibilità, priorità e suono)
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Compleanni & Notifiche',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
        sound: 'default',
        showBadge: true,
        enableVibration: true,
        enableLights: true,
      });
    }

    // Cancella le notifiche programmate precedenti per evitare duplicati
    await Notifications.cancelAllScheduledNotificationsAsync();

    const groups = await fetchGroups();
    const scheduledPlayerIds = new Set<string>();
    const now = new Date();
    const currentYear = now.getFullYear();

    for (const g of groups) {
      if (g.show_birthday_notifications === false) continue;
      const players = await fetchPlayers({ group_id: g.id });

      for (const p of players) {
        if (p.date_of_birth && !scheduledPlayerIds.has(p.id)) {
          scheduledPlayerIds.add(p.id);

          const parts = String(p.date_of_birth).split('T')[0].split('-');
          if (parts.length < 3) continue;
          const birthMonth = parseInt(parts[1], 10) - 1; // 0-11
          const birthDay = parseInt(parts[2], 10);       // 1-31

          // Calcola la data esatta del prossimo compleanno alle ore 08:00 AM
          let nextBday = new Date(currentYear, birthMonth, birthDay, 8, 0, 0, 0);

          // Se per quest'anno le 08:00 AM del compleanno sono già passate
          if (nextBday.getTime() <= now.getTime()) {
            // Se OGGI è il compleanno, invia subito la notifica con priorità massima
            if (now.getMonth() === birthMonth && now.getDate() === birthDay) {
              await Notifications.scheduleNotificationAsync({
                identifier: `bday_today_${p.id}_${now.getTime()}`,
                content: {
                  title: "🎂 Buon Compleanno!",
                  body: `Oggi è il compleanno di ${p.nickname}! Ricordati di fargli gli auguri! ⚽🎉`,
                  data: { playerId: p.id, groupId: g.id },
                  sound: true,
                  priority: Notifications.AndroidNotificationPriority.MAX,
                  channelId: 'default',
                },
                trigger: { seconds: 1 },
              });
            }
            // Programma per l'anno prossimo alle 08:00 AM
            nextBday = new Date(currentYear + 1, birthMonth, birthDay, 8, 0, 0, 0);
          }

          // Programma l'allarme esatto nel sistema operativo Android/iOS per il prossimo compleanno alle 08:00 AM
          try {
            await Notifications.scheduleNotificationAsync({
              identifier: `bday_exact_${p.id}`,
              content: {
                title: "🎂 Buon Compleanno!",
                body: `Oggi è il compleanno di ${p.nickname}! Ricordati di fargli gli auguri! ⚽🎉`,
                data: { playerId: p.id, groupId: g.id },
                sound: true,
                priority: Notifications.AndroidNotificationPriority.MAX,
                channelId: 'default',
              },
              trigger: nextBday,
            });
          } catch (trigErr) {
            console.warn("Exact date trigger warning for:", p.nickname, trigErr);
          }
        }
      }
    }
  } catch (e) {
    console.error("Birthday notification error:", e);
  }
};

export const getBackgroundImage = async () => null;
export const setBackgroundImage = async (uri: string | null) => {};

const fetchImageAsDataUrlWeb = async (url: string, timeoutMs = 20000): Promise<string> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const mime = res.headers.get('content-type') || blob.type || '';
    if (mime && (mime.startsWith('text/') || mime.includes('json'))) {
      throw new Error(`Invalid image content-type: ${mime}`);
    }
    if (!blob || blob.size < 100) {
      throw new Error('Empty image response');
    }
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string' && reader.result.length > 100) {
          resolve(reader.result);
        } else {
          reject(new Error('Impossibile convertire lo stemma.'));
        }
      };
      reader.onerror = () => reject(new Error('Errore lettura immagine.'));
      reader.readAsDataURL(blob);
    });
  } finally {
    clearTimeout(timer);
  }
};

export const generateAiTeamLogo = async (userPrompt: string): Promise<string> => {
  const cleanPrompt = userPrompt.trim().replace(/[\r\n]+/g, ' ');
  const enhancedPrompt = `Professional sports team crest emblem badge, ${cleanPrompt}, vector art, 8k resolution, centered, vibrant colors, no text errors`;
  const encoded = encodeURIComponent(enhancedPrompt);
  const seed = Math.floor(Math.random() * 1000000);

  const imageUrl = `https://image.pollinations.ai/prompt/${encoded}?model=flux&width=128&height=128&nologo=true&seed=${seed}&key=pollinations`;
  const seedVal = encodeURIComponent(cleanPrompt + '_' + seed);
  const styleTypes = ['shapes', 'identicon', 'bottts', 'icons', 'initials'];
  const stylePicked = styleTypes[seed % styleTypes.length];
  const fallbackUrl = `https://api.dicebear.com/7.x/${stylePicked}/png?seed=${seedVal}&size=128&backgroundColor=007aff,ff3b30,34c759,ffd60a,5856d6`;

  if (Platform.OS === 'web') {
    // 1. TENTATIVO 1 SU WEB: Pollinations AI via fetch (senza header User-Agent vietato dai browser)
    try {
      return await fetchImageAsDataUrlWeb(imageUrl, 25000);
    } catch (e) {
      console.warn("Pollinations AI web attempt skipped/fallback:", e);
    }

    // 2. FALLBACK SU WEB: Dicebear PNG/SVG via fetch
    return await fetchImageAsDataUrlWeb(fallbackUrl, 15000);
  }

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
  };

  // 1. TENTATIVO 1 NATIVE: Pollinations AI Image Generator
  try {
    const fileUri = (FileSystem.documentDirectory || FileSystem.cacheDirectory || '') + `ai_logo_${Date.now()}_${seed}.png`;
    const dlRes = await FileSystem.downloadAsync(imageUrl, fileUri, { headers });

    if (dlRes.status === 200) {
      const base64Data = await FileSystem.readAsStringAsync(dlRes.uri, {
        encoding: FileSystem.EncodingType.Base64
      });
      try { await FileSystem.deleteAsync(dlRes.uri, { idempotent: true }); } catch {}

      if (base64Data && base64Data.length > 100) {
        return `data:image/png;base64,${base64Data}`;
      }
    }
  } catch (e) {
    console.warn("Pollinations AI primary attempt skipped/fallback:", e);
  }

  // 2. FALLBACK GARANTITO AL 100%: Dicebear High Definition Vector Sports Emblem Generator
  try {
    const fallbackFileUri = (FileSystem.documentDirectory || FileSystem.cacheDirectory || '') + `ai_logo_fb_${Date.now()}.png`;
    const fbDlRes = await FileSystem.downloadAsync(fallbackUrl, fallbackFileUri);

    if (fbDlRes.status === 200) {
      const base64Data = await FileSystem.readAsStringAsync(fbDlRes.uri, {
        encoding: FileSystem.EncodingType.Base64
      });
      try { await FileSystem.deleteAsync(fbDlRes.uri, { idempotent: true }); } catch {}

      if (base64Data && base64Data.length > 100) {
        return `data:image/png;base64,${base64Data}`;
      }
    }
  } catch (e) {
    console.warn("Dicebear fallback download failed:", e);
  }

  // 3. ULTIMA RISERVA CON DIRECT FETCH
  const finalRes = await fetch(fallbackUrl);
  const blob = await finalRes.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string' && reader.result.length > 100) {
        resolve(reader.result);
      } else {
        reject(new Error('Impossibile caricare lo stemma.'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};
