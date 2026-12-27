import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-theme';
import type { BannerRecord } from '@/types/models';

const LOCAL_BANNER_MAP = {
  shree: require('@/assets/images/Shree Seva Aqua Cooling Banner.png'),
  drought: require('@/assets/images/brand/banner-save-water.jpg'),
  pure: require('@/assets/images/brand/banner-pure-water.jpg'),
  urgent: require('@/assets/images/brand/banner-urgent-delivery.jpg'),
  events: require('@/assets/images/brand/banner-events.jpg'),
  festival: require('@/assets/images/brand/banner-festival.jpg'),
  advance: require('@/assets/images/brand/banner-advance.jpg'),
} as const;

export function PromoCarousel({
  banners,
  onBannerPress,
}: {
  banners: BannerRecord[];
  onBannerPress?: (banner: BannerRecord) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const { colors } = useAppTheme();
  const cardWidth = Math.min(windowWidth - Spacing.lg * 2, 680);
  const cardHeight = Math.round((cardWidth * 9) / 16); // Strict 16:9 aspect ratio

  const listRef = useRef<FlatList<BannerRecord>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % banners.length;
        listRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (banners.length === 0) return null;

  return (
    <View style={{ marginBottom: Spacing.lg }}>
      <FlatList
        ref={listRef}
        data={banners}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + Spacing.sm}
        decelerationRate="fast"
        getItemLayout={(_, index) => ({
          length: cardWidth + Spacing.sm,
          offset: (cardWidth + Spacing.sm) * index,
          index,
        })}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / (cardWidth + Spacing.sm));
          setActiveIndex(Math.max(0, Math.min(banners.length - 1, idx)));
        }}
        ItemSeparatorComponent={() => <View style={{ width: Spacing.sm }} />}
        renderItem={({ item }) => {
          const useRemote =
            item.imageUrl && item.imageUrl.startsWith('https://') && !failedUrls[item.id];
          const fallbackSource =
            LOCAL_BANNER_MAP[item.localAssetKey || 'pure'] || LOCAL_BANNER_MAP.pure;

          const isArtworkBanner = !useRemote && item.localAssetKey === 'shree';

          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => onBannerPress?.(item)}
              style={{
                width: cardWidth,
                height: cardHeight,
                borderRadius: Radius.xl,
                overflow: 'hidden',
                backgroundColor: isArtworkBanner ? '#FFFFFF' : colors.primaryDark,
                borderWidth: isArtworkBanner ? 1 : 0,
                borderColor: colors.border,
              }}>
              <Image
                source={useRemote ? { uri: item.imageUrl } : fallbackSource}
                style={StyleSheet.absoluteFill}
                contentFit={isArtworkBanner ? 'contain' : 'cover'}
                transition={250}
                onError={() => {
                  if (useRemote) {
                    setFailedUrls((prev) => ({ ...prev, [item.id]: true }));
                  }
                }}
              />
              {!isArtworkBanner ? (
                <LinearGradient
                  colors={['rgba(3,37,65,0.88)', 'rgba(3,37,65,0.52)', 'rgba(3,37,65,0.08)']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={[StyleSheet.absoluteFill, { justifyContent: 'center', padding: Spacing.lg }]}>
                  <View style={{ maxWidth: '72%' }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        color: '#FFFFFF',
                        fontSize: 18,
                        fontWeight: '800',
                        lineHeight: 22,
                      }}>
                      {item.title}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={{
                        color: 'rgba(255,255,255,0.9)',
                        fontSize: 12,
                        marginTop: 5,
                        lineHeight: 16,
                      }}>
                      {item.subtitle}
                    </Text>
                    {item.ctaLabel ? (
                      <View
                        style={{
                          marginTop: Spacing.sm,
                          backgroundColor: '#38BDF8',
                          alignSelf: 'flex-start',
                          paddingHorizontal: 12,
                          paddingVertical: 5,
                          borderRadius: Radius.pill,
                        }}>
                        <Text style={{ color: '#062033', fontSize: 11, fontWeight: '800' }}>
                          {item.ctaLabel}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </LinearGradient>
              ) : null}
            </Pressable>
          );
        }}
      />

      {banners.length > 1 ? (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            gap: 6,
            marginTop: Spacing.sm,
          }}>
          {banners.map((b, i) => (
            <View
              key={b.id}
              style={{
                width: i === activeIndex ? 20 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: i === activeIndex ? colors.primary : colors.borderStrong,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
