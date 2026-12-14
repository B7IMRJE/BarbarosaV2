import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import ThemedButton from '../../components/theme/ThemedButton';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../theme/useTheme';

type CrewSlot = { id: string; technician_company_user_id: string };
type CrewMember = { id: string; full_name?: string | null };
const requestTypeStyle = { fontSize: 15, fontWeight: '700' as const };
const metaTextStyle = { fontSize: 13 };
const getMemberDisplayName = (member: CrewMember) => member.full_name || 'Team member';

export default function DispatchCrewPanel({ companyId, slot, technicians }: { companyId: string; slot: CrewSlot; technicians: CrewMember[] }) {
    const { theme } = useTheme();
    const [members, setMembers] = useState<{ company_user_id: string; role_on_schedule: string }[]>([]);
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const load = useCallback(async () => {
        setLoaded(false);
        try {
        const { data, error } = await supabase.from('job_schedule_slot_assignments').select('company_user_id, role_on_schedule').eq('company_id', companyId).eq('schedule_slot_id', slot.id).neq('status', 'removed');
        if (error) { setMessage('Could not load crew: ' + error.message); return; }
        setMembers(data || []);
        setLoaded(true);
        } catch {
            setMessage('Could not load crew. Check your connection and try again.');
        }
    }, [companyId, slot.id]);
    useEffect(() => { void load(); }, [load]);
    const change = async (userId: string, remove: boolean) => {
        setBusy(true); setMessage('');
        try {
        const { error } = await supabase.rpc(remove ? 'remove_job_schedule_slot_assignment' : 'set_job_schedule_slot_assignment', {
            p_company_id: companyId, p_schedule_slot_id: slot.id, p_company_user_id: userId,
            ...(!remove ? { p_role_on_schedule: 'technician' } : {}),
        });
        if (error) setMessage('Crew update failed: ' + error.message);
        else await load();
        } catch {
            setMessage('Crew update could not be confirmed. Refresh before trying again.');
            await load();
        } finally {
            setBusy(false);
        }
    };
    return <View style={{ gap: 8, padding: 10 }}><Text style={[requestTypeStyle, { color: theme.colors.text }]}>Assigned crew</Text>
        <Text style={[metaTextStyle, { color: theme.colors.mutedText }]}>Lead: {getMemberDisplayName(technicians.find(t => t.id === slot.technician_company_user_id) || { id: slot.technician_company_user_id } as CrewMember)}</Text>
        {technicians.filter(t => t.id !== slot.technician_company_user_id).map(t => {
            const assigned = members.some(m => m.company_user_id === t.id);
            return <ThemedButton key={t.id} title={`${assigned ? 'Remove' : 'Add'} ${getMemberDisplayName(t)}`} variant="secondary" disabled={busy || !loaded} onPress={() => void change(t.id, assigned)} />;
        })}
        {!!message && <Text style={{ color: theme.colors.danger }}>{message}</Text>}
    </View>;
}
