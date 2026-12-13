import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons/Icon';
import { useAccountPlan, accountPlanKey, shouldShowPlanIntro } from '@/hooks/use-account-plan';
import { useAccountSetup } from '@/hooks/use-setup';
import { plansApi, type AccountPlan } from '@/lib/api/plans';
import { useAuthStore } from '@/store/auth-store';
import { usePlanModal, type PlanFeature } from '@/store/plan-store';
import { fonts } from '@/theme/tokens';

const offers = [
  {
    id: 'free',
    name: 'Free',
    price: '₹0',
    allowance: '5 briefs across your account',
    features: [
      'Very limited AI usage (approx. 2–3 prompts)',
      '1 starter template: Fashion shopping app',
      'Manual and MCP editing',
      'Images in brief tables, preview and sharing',
    ],
    details: 'AI attachments, audio, documents and export require a paid plan.',
  },
  {
    id: 'premium',
    name: 'Premium',
    price: '—',
    allowance: '20 briefs',
    features: [
      'More AI prompts and templates',
      'File access',
      'Preview and export',
      'Everything in Free',
    ],
    details: 'Coming soon. Pricing will be announced at launch.',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '₹599',
    allowance: 'Unlimited briefs',
    features: [
      'Higher prompt limits',
      'More template options',
      'Advanced MCP workflows',
      'Everything in Premium',
    ],
    details: 'Coming soon.',
  },
  {
    id: 'team',
    name: 'Team',
    price: '₹1,999',
    allowance: 'Unlimited briefs',
    features: [
      'Shared prompt allowance',
      'More workspace and access controls',
      'Team collaboration tools',
      'Everything in Pro',
    ],
    details: 'Coming soon.',
  },
] as const;
const reasons: Record<PlanFeature, string> = {
  plans: 'Compare what is included today and what is coming next.',
  templates:
    'Free includes the Fashion shopping app template. Other templates require a paid plan.',
  files: 'Attachments in AI brief creation, audio, and documents require a paid plan.',
  briefImages:
    'Image access is currently unavailable. Retry loading your plan or check your brief permissions.',
  export: 'Export requires a paid plan. You can still view and edit your brief.',
  prompts: 'Your Free AI prompts are used up. You can keep editing your briefs manually.',
  briefs: 'Your brief limit has been reached. Delete an existing brief to free a slot.',
};

export function PlanModal() {
  const userId = useAuthStore((state) => state.session?.user.id);
  const { feature, close } = usePlanModal();
  const account = useAccountPlan();
  const setup = useAccountSetup();
  const client = useQueryClient();
  const [dismissedUser, setDismissedUser] = useState<string>();
  const [selectedOffer, setSelected] = useState<AccountPlan['plan']>();
  const selected = selectedOffer ?? account.data?.plan ?? 'free';
  const [expanded, setExpanded] = useState<string[]>([]);
  const intro = shouldShowPlanIntro(setup.data?.completed_at, account.data, userId, dismissedUser);
  const visible = !!userId && (intro || feature !== null);
  const acknowledge = useMutation({
    mutationFn: plansApi.intro,
    onSuccess: (data) => client.setQueryData(accountPlanKey(userId), data),
  });
  function dismiss() {
    setSelected(undefined);
    setExpanded([]);
    close();
    if (intro) {
      setDismissedUser(userId);
      acknowledge.mutate();
    }
  }
  const current = account.data?.plan ?? 'free';
  const unavailable = selected !== current;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={dismiss}
      presentationStyle="fullScreen">
      <SafeAreaView style={styles.screen}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close plans"
            onPress={dismiss}
            style={styles.close}>
            <Icon name="close" size={18} color="#111111" />
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>
            Choose the plan that&apos;s right for you
          </Text>
          <Text style={styles.subtitle}>
            {feature
              ? reasons[feature]
              : 'Start with Free. Explore more ways to build better briefs.'}
          </Text>
          {account.isPending && <ActivityIndicator color="#ff753b" />}
          {!!account.error && (
            <Pressable onPress={() => void account.refetch()} accessibilityRole="button">
              <Text style={styles.error}>{account.error.message} Tap to retry.</Text>
            </Pressable>
          )}
          {offers.map((offer) => {
            const active = selected === offer.id;
            const more = expanded.includes(offer.id);
            return (
              <Pressable
                key={offer.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setSelected(offer.id)}
                style={[styles.card, active && styles.activeCard]}>
                <View style={styles.row}>
                  <Text style={styles.planName}>{offer.name}</Text>
                  <Text style={styles.price}>{offer.price}</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.allowance}>{offer.allowance}</Text>
                  <Text style={styles.badge}>
                    {current === offer.id ? 'Current plan' : 'Coming soon'}
                  </Text>
                </View>
                {offer.id === 'free' && account.data && (
                  <Text style={styles.caption}>
                    {account.data.briefsUsed}/{account.data.briefLimit ?? '∞'} briefs ·{' '}
                    {account.data.promptsRemaining} AI prompts remaining
                  </Text>
                )}
                <View style={styles.divider} />
                {offer.features.slice(0, more ? undefined : 2).map((item) => (
                  <View key={item} style={styles.feature}>
                    <Icon name="check" size={14} color="#ff753b" />
                    <Text style={styles.featureText}>{item}</Text>
                  </View>
                ))}
                {more && <Text style={styles.caption}>{offer.details}</Text>}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${more ? 'Hide' : 'Show'} ${offer.name} features`}
                  onPress={() =>
                    setExpanded((value) =>
                      more ? value.filter((id) => id !== offer.id) : [...value, offer.id]
                    )
                  }
                  style={styles.more}>
                  <Text style={styles.moreText}>{more ? 'Show less' : 'Show all features'}</Text>
                  <Icon name="chevron" size={12} color="#111111" />
                </Pressable>
              </Pressable>
            );
          })}
          <Text style={styles.caption}>
            Paid plans are coming soon. No payment is taken and no plan changes are made here.
          </Text>
        </ScrollView>
        <View style={styles.footer}>
          {unavailable && (
            <Text style={styles.footerHint}>
              This plan is not available yet. You can continue with{' '}
              {current === 'free' ? 'Free' : current}.
            </Text>
          )}
          <Pressable accessibilityRole="button" onPress={dismiss} style={styles.continue}>
            <Text style={styles.continueText}>
              {current === 'free' ? 'Continue with Free' : 'Continue'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8f7f5' },
  content: { padding: 22, gap: 14, paddingBottom: 24 },
  close: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e6e3df',
    marginBottom: 6,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: '#101010',
    maxWidth: 340,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 20,
    color: '#706b65',
    marginBottom: 6,
  },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e1dc',
    borderRadius: 14,
    padding: 17,
    gap: 9,
  },
  activeCard: { backgroundColor: '#fff5ef', borderColor: '#ff753b' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  planName: { fontFamily: fonts.semibold, fontSize: 21, color: '#111111' },
  price: { fontFamily: fonts.semibold, fontSize: 20, color: '#111111' },
  allowance: { fontFamily: fonts.medium, fontSize: 12, color: '#514c46', flex: 1 },
  badge: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: '#a54b26',
    backgroundColor: '#ffebe0',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  divider: { height: 1, backgroundColor: '#e8e1da', marginVertical: 3 },
  feature: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' },
  featureText: { flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: '#242424' },
  caption: { fontFamily: fonts.body, fontSize: 11, lineHeight: 17, color: '#76706a' },
  more: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 32 },
  moreText: { fontFamily: fonts.medium, fontSize: 11, color: '#222222' },
  footer: {
    padding: 18,
    gap: 8,
    backgroundColor: '#ffffff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e1dc',
  },
  continue: {
    backgroundColor: '#ff753b',
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueText: { fontFamily: fonts.semibold, fontSize: 15, color: '#ffffff' },
  footerHint: { fontSize: 11, color: '#706b65', textAlign: 'center' },
  error: { color: '#b42318', fontSize: 12, lineHeight: 18 },
});
