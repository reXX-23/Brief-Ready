import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { DimensionValue } from 'react-native';
import { SafeScreen } from '@/components/layout/SafeScreen';
import { useTheme } from '@/theme/ThemeProvider';

function Skeleton({
  width,
  height,
  radius = 4,
}: {
  width: DimensionValue;
  height: number;
  radius?: number;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ width, height, borderRadius: radius, backgroundColor: colors.surfaceSubtle }} />
  );
}

export function BriefRowsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View accessible accessibilityLabel="Loading briefs" accessibilityState={{ busy: true }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: count }, (_, index) => (
          <View key={index} style={styles.listRow}>
            <View style={styles.chevron}>
              <Skeleton width={12} height={12} />
            </View>
            <Skeleton width={18} height={18} />
            <View style={styles.title}>
              <Skeleton width={index % 2 ? '62%' : '82%'} height={18} />
            </View>
            <Skeleton width={24} height={16} />
            <View style={styles.trailing}>
              <Skeleton width={16} height={16} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function BriefDetailSkeleton() {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const detailWidth = Math.min(320, Math.max(240, width - 88));
  return (
    <SafeScreen backgroundColor={isDark ? colors.background : '#f8f8f6'}>
      <View
        style={styles.screen}
        accessible
        accessibilityLabel="Loading brief details"
        accessibilityState={{ busy: true }}>
        <View
          style={styles.topBar}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <Skeleton width={22} height={22} />
          <View style={styles.spacer} />
          <Skeleton width={22} height={22} />
          <Skeleton width={24} height={16} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <View style={styles.heading}>
            <Skeleton width="72%" height={34} />
            <Skeleton width="94%" height={16} />
            <Skeleton width="65%" height={16} />
          </View>
          {[3, 2, 3].map((rows, section) => (
            <View key={section} style={styles.section}>
              <View style={styles.sectionHeading}>
                <Skeleton width={17} height={17} />
                <Skeleton width={section === 1 ? 100 : 135} height={20} />
                <Skeleton width={62} height={24} radius={16} />
                <Skeleton width={70} height={34} radius={5} />
              </View>
              <View style={[styles.table, { borderColor: colors.border }]}>
                {Array.from({ length: rows + 1 }, (_, row) => (
                  <View
                    key={row}
                    style={[
                      styles.tableRow,
                      { minHeight: row === 0 ? 38 : 58, borderBottomColor: colors.border },
                    ]}>
                    {[detailWidth, 220, 118].map((cellWidth, column) => (
                      <View
                        key={column}
                        style={[
                          styles.cell,
                          { width: cellWidth, borderRightColor: colors.border },
                        ]}>
                        <Skeleton
                          width={column === 0 ? '78%' : '64%'}
                          height={row === 0 ? 12 : 16}
                        />
                        {row > 0 && column !== 2 && <Skeleton width="48%" height={12} />}
                      </View>
                    ))}
                  </View>
                ))}
                <View style={styles.footer}>
                  <Skeleton width={90} height={32} radius={20} />
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </SafeScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  spacer: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 24, paddingBottom: 48 },
  heading: { gap: 8 },
  section: { gap: 10 },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  table: { borderWidth: 1, borderRadius: 6, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  cell: {
    padding: 10,
    justifyContent: 'center',
    gap: 6,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  footer: { padding: 8 },
  listRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  chevron: { width: 20 },
  title: { flex: 1 },
  trailing: { width: 32, alignItems: 'center' },
});
