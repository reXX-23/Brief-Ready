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
            <Icon name="close" size={20} color="#44403c" />
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>
            Choose the plan that&apos;s right for you
          </Text>
          <Text style={styles.subtitle}>
            {feature
              ? reasons[feature]
              : 'Start with Free. Explore more ways to build better briefs.'}
          </Text>
          {account.isPending && <ActivityIndicator color="#c2410c" />}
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
                style={({ pressed }) => [
                  styles.card,
                  active && styles.activeCard,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.row}>
                  <View style={styles.planHeading}>
                    <View style={[styles.selection, active && styles.activeSelection]}>
                      {active && <Icon name="check" size={14} color="#ffffff" />}
                    </View>
                    <Text style={styles.planName}>{offer.name}</Text>
                  </View>
                  <Text style={styles.price}>{offer.price}</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.allowance}>{offer.allowance}</Text>
                  <Text style={[styles.badge, current === offer.id && styles.currentBadge]}>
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
                    <View style={styles.featureIcon}>
                      <Icon name="check" size={13} color="#c2410c" />
                    </View>
                    <Text style={styles.featureText}>{item}</Text>
                  </View>
                ))}
                {more && <Text style={styles.caption}>{offer.details}</Text>}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${more ? 'Hide' : 'Show'} ${offer.name} features`}
                  accessibilityState={{ expanded: more }}
                  onPress={() =>
                    setExpanded((value) =>
                      more ? value.filter((id) => id !== offer.id) : [...value, offer.id]
                    )
                  }
                  style={styles.more}>
                  <Text style={styles.moreText}>{more ? 'Show less' : 'Show all features'}</Text>
                  <View style={more && styles.expandedChevron}>
                    <Icon name="chevron" size={16} color="#9a3412" />
                  </View>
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
          <Pressable
            accessibilityRole="button"
            onPress={dismiss}
            style={({ pressed }) => [styles.continue, pressed && styles.pressed]}>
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
  screen: { flex: 1, backgroundColor: '#faf9f7' },
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 28,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e7e2dc',
    alignSelf: 'flex-end',
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: '#1c1917',
  },
  subtitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 22,
    color: '#78716c',
    marginBottom: 6,
  },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e7e2dc',
    borderRadius: 20,
    padding: 20,
    gap: 12,
  },
  activeCard: { backgroundColor: '#fff7ed', borderColor: '#c2410c' },
  pressed: { opacity: 0.8 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  planHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selection: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#d6d3d1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSelection: { backgroundColor: '#c2410c', borderColor: '#c2410c' },
  planName: { fontFamily: fonts.semibold, fontSize: 21, color: '#1c1917' },
  price: { fontFamily: fonts.semibold, fontSize: 22, color: '#1c1917' },
  allowance: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 20,
    color: '#57534e',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 140,
  },
  badge: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: '#57534e',
    backgroundColor: '#f5f5f4',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  currentBadge: { color: '#9a3412', backgroundColor: '#ffedd5' },
  divider: { height: 1, backgroundColor: '#e7e2dc', marginVertical: 2 },
  feature: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  featureIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ffedd5',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  featureText: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 21,
    color: '#44403c',
  },
  caption: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 19, color: '#78716c' },
  more: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    alignItems: 'center',
    minHeight: 44,
  },
  moreText: { fontFamily: fonts.semibold, fontSize: 13, color: '#9a3412' },
  expandedChevron: { transform: [{ rotate: '180deg' }] },
  footer: {
    padding: 18,
    gap: 8,
    backgroundColor: '#ffffff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e7e2dc',
  },
  continue: {
    backgroundColor: '#c2410c',
    borderRadius: 14,
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 20,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueText: { fontFamily: fonts.semibold, fontSize: 15, color: '#ffffff' },
  footerHint: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 19,
    color: '#78716c',
    textAlign: 'center',
  },
  error: { fontFamily: fonts.semibold, color: '#b42318', fontSize: 12, lineHeight: 18 },
});
