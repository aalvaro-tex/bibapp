import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { Spacing } from "@/constants/theme";
import { Platform } from "react-native";
import { useStudySession } from "@/context/study-session-context";
import {
  FeedSessionItem,
  SessionStampItem,
  SessionWithStamps,
  getFriendsStudyFeedWithStamps,
  toggleSessionStamp,
} from "@/lib/social";
import {
  normalizeStampShape,
  type StampShapeId,
} from "@/lib/stamps";
import { supabase } from "@/lib/supabase";
import { SessionCard } from "@/components/session-card";
import { GlassView } from "expo-glass-effect";
import { router } from "expo-router";
import { useUserSettings } from "@/context/user-settings-context";
import { BibWordmarkSvg } from "@/components/bib-wordmark-svg";

export default function HomeFeedScreen() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const insets = useSafeAreaInsets();
  // scroll a inicio
  const listRef = useRef<FlatList<SessionWithStamps>>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { isSessionActive, isModalVisible } = useStudySession();
  const TAB_CAPSULE_CLEARANCE = Math.max(insets.bottom, 24) + 20; // ~80-90 px
  const SESSION_BAR_CLEARANCE = 76; // Altura aprox. de la barra Tiempo/Temas + separación
  const isFloatingBarVisible = isSessionActive && !isModalVisible;
  const scrollTopBottom = isFloatingBarVisible
    ? TAB_CAPSULE_CLEARANCE + SESSION_BAR_CLEARANCE
    : TAB_CAPSULE_CLEARANCE;

  const handleScroll = useCallback(
    (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      const offsetY = event.nativeEvent.contentOffset.y;
      setShowScrollTop((prev) => {
        const next = offsetY > 260;
        return prev === next ? prev : next;
      });
    },
    []
  );

  const handleScrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);



  const { isAuthenticated, profileId, username } = useUserSettings();
  const [sessions, setSessions] = useState<SessionWithStamps[]>([]);
  const [currentStampShape, setCurrentStampShape] =
    useState<StampShapeId>("classic");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCurrentStampShape = useCallback(async () => {
    if (profileId === null) {
      setCurrentStampShape("classic");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("stamp_shape")
        .eq("id", profileId)
        .maybeSingle();

      if (error) throw error;
      if (data?.stamp_shape) {
        setCurrentStampShape(normalizeStampShape(data.stamp_shape));
      }
    } catch (err) {
      console.error("Error cargando silueta del usuario actual:", err);
    }
  }, [profileId]);

  const loadFeed = useCallback(
    async (isRefresh = false) => {
      if (profileId === null) {
        setSessions([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const items = await getFriendsStudyFeedWithStamps(profileId, {
          includeSelf: false,
        });
        setSessions(items);
      } catch (err) {
        console.error("Error cargando feed de amigos:", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [profileId]
  );

  const handleToggleStamp = useCallback(
    async (sessionItem: FeedSessionItem, nextStamped: boolean) => {
      if (profileId === null) return;

      const sessionIdNum = Number(sessionItem.id);
      const stamperIdNum = Number(profileId);
      const currentlyStamped = !nextStamped;

      try {
        const finalStamped = await toggleSessionStamp(
          sessionIdNum,
          stamperIdNum,
          currentlyStamped
        );

        setSessions((prev) =>
          prev.map((s) => {
            if (Number(s.id) !== sessionIdNum) return s;
            const existing = s.stamps ?? [];
            const withoutMe = existing.filter(
              (st) => st.stamper_id !== stamperIdNum
            );

            if (!finalStamped) {
              return { ...s, stamps: withoutMe };
            }

            const newStamp: SessionStampItem = {
              id: Date.now(),
              session_id: sessionIdNum,
              stamper_id: stamperIdNum,
              username: username?.trim() || `Usuario #${stamperIdNum}`,
              stamp_shape: currentStampShape,
              created_at: new Date().toISOString(),
            };

            return {
              ...s,
              stamps: [...withoutMe, newStamp],
            };
          })
        );
      } catch (err) {
        console.error("Error guardando sello Bib en Supabase:", err);
      }
    },
    [profileId, username, currentStampShape]
  );

  const handleOpenInfoApp = () => {
    router.push("/info");
  };

  useEffect(() => {
    void loadCurrentStampShape();
    void loadFeed(false);
  }, [loadCurrentStampShape, loadFeed]);

  const bgColor = isDark ? "#09090B" : "#FFFFFF";
  const borderColor = isDark ? "#27272A" : "#E4E4E7";
  const textColor = isDark ? "#FFFFFF" : "#000000";
  const secondaryColor = isDark ? "#A1A1AA" : "#71717A";

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: bgColor,
          paddingTop: insets.top,
        },
      ]}
    >
      <View style={[styles.topBar, { borderBottomColor: borderColor }]}>
        <View style={styles.headerRow}>
          <View style={styles.leftActionGroup}>
            {isAuthenticated && (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/social-modal",
                    params: { tab: "search" },
                  })
                }
                accessibilityLabel="Buscar usuarios"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.searchButton,
                  pressed && { opacity: 0.6 },
                ]}
              >
                <GlassView
                  style={styles.nativeGlassButton}
                  glassEffectStyle="regular"
                  isInteractive
                >
                  <MaterialIcons
                    name="person-add"
                    size={24}
                    color={isDark ? "#FFFFFF" : "#000000"}
                  />
                </GlassView>
              </Pressable>
            )}

            {!isAuthenticated && (
              <Pressable
                onPress={() => router.push("/login")}
                accessibilityLabel="Iniciar sesión o registrarse"
                hitSlop={8}
                style={({ pressed }) => [
                  pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
                ]}
              >
                <GlassView
                  style={styles.loginGlassButton}
                  glassEffectStyle="regular"
                  isInteractive
                >
                  <Text style={styles.loginButtonText}>Iniciar sesión</Text>
                </GlassView>
              </Pressable>
            )}
          </View>

          <View style={styles.centerTitleWrapper} pointerEvents="none">
            <BibWordmarkSvg color={textColor} height={24} />
          </View>

          <View style={styles.rightActionGroup}>
            <Pressable
              onPress={handleOpenInfoApp}
              accessibilityLabel="Información de la aplicación"
              hitSlop={8}
              style={({ pressed }) => [
                pressed && { opacity: 0.75, transform: [{ scale: 0.96 }] },
              ]}
            >
              <GlassView
                style={styles.nativeGlassButton}
                glassEffectStyle="regular"
                isInteractive
              >
                <MaterialCommunityIcons
                  name="information-outline"
                  size={24}
                  color={isDark ? "#FFFFFF" : "#000000"}
                />
              </GlassView>
            </Pressable>
          </View>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={sessions}
          keyExtractor={(item) => String(item.id)}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          renderItem={({ item }) => (
            <SessionCard
              item={item}
              currentUserId={profileId}
              currentUsername={username}
              currentStampShape={currentStampShape}
              initialStamps={(item.stamps ?? []).map((st) => ({
                id: st.id,
                stamperId: st.stamper_id,
                username: st.username,
                shape: st.stamp_shape,
              }))}
              onToggleStamp={handleToggleStamp}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void loadCurrentStampShape();
                void loadFeed(true);
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <MaterialIcons name="group" size={44} color={secondaryColor} />
              <Text style={[styles.emptyTitle, { color: textColor }]}>
                Tu feed de amigos está vacío
              </Text>
              <Text style={[styles.emptySubtitle, { color: secondaryColor }]}>
                Sigue a otros estudiantes para ver aquí sus sesiones de estudio,
                asignaturas y temas.
              </Text>
            </View>
          }
        />
      )}

      {showScrollTop && (
        <Pressable
          onPress={handleScrollToTop}
          accessibilityLabel="Subir al inicio de la lista de sesiones"
          hitSlop={8}
          style={({ pressed }) => [
            styles.scrollTopButton,
            {
              bottom: scrollTopBottom,
              borderColor,
            },
            pressed && styles.scrollTopButtonPressed,
          ]}
        >
          <GlassView
            style={styles.scrollTopGlass}
            glassEffectStyle="regular"
            isInteractive
          >
            <MaterialIcons name="arrow-upward" size={22} color="#FFFFFF" />
          </GlassView>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: {
    paddingHorizontal: 0,
    paddingVertical: 0,
    paddingBottom: Spacing.six,
    gap: 5,
    flexGrow: 1,
  },
  emptyBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
    gap: 10,
    paddingVertical: 60,
  },
  emptyTitle: { fontSize: 17, fontWeight: "700", textAlign: "center" },
  emptySubtitle: { fontSize: 14, textAlign: "center", maxWidth: 280 },
  topBar: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchButton: {
    alignItems: "center",
    justifyContent: "center",
  },
  nativeGlassButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  loginGlassButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#5a835f",
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  leftActionGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 1,
  },
  centerTitleWrapper: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  rightActionGroup: {
    flexDirection: "row",
    alignItems: "center",
    zIndex: 1,
  },
  scrollTopButton: {
    position: "absolute",
    right: Spacing.four,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 20,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  scrollTopGlass: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#5a835f",
  },
  scrollTopButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
});