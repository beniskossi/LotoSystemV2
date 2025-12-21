import { supabase, isSupabaseConfigured } from './supabaseClient';

const WATCHLIST_KEY = 'lotopro_user_watchlist';

export const getWatchlist = (): number[] => {
    try {
        const raw = localStorage.getItem(WATCHLIST_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        return [];
    }
};

/**
 * Synchronise la Watchlist entre le stockage local et le Cloud Supabase.
 */
export const syncWatchlist = async () => {
    if (!isSupabaseConfigured()) return;
    try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
            const { data, error } = await supabase
                .from('user_preferences')
                .select('watchlist')
                .eq('user_id', session.user.id)
                .single();

            if (!error && data && data.watchlist) {
                const cloudList = data.watchlist as number[];
                const localList = getWatchlist();
                
                // Union des deux listes pour ne rien perdre
                const merged = [...new Set([...cloudList, ...localList])].sort((a,b) => a-b).slice(0, 10);
                localStorage.setItem(WATCHLIST_KEY, JSON.stringify(merged));
                
                if (merged.length !== cloudList.length) {
                    await supabase.from('user_preferences').upsert({ 
                        user_id: session.user.id, 
                        watchlist: merged, 
                        updated_at: new Date().toISOString() 
                    });
                }
            } else if (error && error.code === 'PGRST116') {
                // Pas encore de profil distant, on pousse le local
                const local = getWatchlist();
                if(local.length > 0) {
                    await supabase.from('user_preferences').upsert({ user_id: session.user.id, watchlist: local });
                }
            }
        }
    } catch (e) { console.warn("Erreur de synchronisation Cloud Watchlist", e); }
};

export const addToWatchlist = (number: number): boolean => {
    const list = getWatchlist();
    if (list.includes(number) || list.length >= 10) return false;
    
    const updated = [...list, number].sort((a, b) => a - b);
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated));
    
    if (isSupabaseConfigured()) {
        supabase.auth.getSession().then(({data}) => {
            if(data.session) {
                supabase.from('user_preferences').upsert({ 
                    user_id: data.session.user.id, 
                    watchlist: updated, 
                    updated_at: new Date().toISOString() 
                });
            }
        });
    }
    return true;
};

export const removeFromWatchlist = (number: number): void => {
    const list = getWatchlist();
    const updated = list.filter(n => n !== number);
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(updated));

    if (isSupabaseConfigured()) {
        supabase.auth.getSession().then(({data}) => {
            if(data.session) {
                supabase.from('user_preferences').upsert({ 
                    user_id: data.session.user.id, 
                    watchlist: updated, 
                    updated_at: new Date().toISOString() 
                });
            }
        });
    }
};

export const isInWatchlist = (number: number): boolean => {
    const list = getWatchlist();
    return list.includes(number);
};
