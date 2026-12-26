import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useColorScheme,
    View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialIcons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as ImagePicker from "expo-image-picker";
import { ThemedText } from "@/components/themed-text";
import {
    StudyShareCard,
    type StudyShareCardHandle,
} from "@/components/study-share-card";
import {
    BreakShareCard,
    type BreakShareCardHandle,
} from "@/components/break-share-card";
import { CrossConfetti } from "@/components/cross-confetti";
import { Spacing } from "@/constants/theme";
import { useStudySession } from "@/context/study-session-context";
import { useUserSettings } from "@/context/user-settings-context";
import {
    getFollowingProfiles,
    SocialProfileItem,
    updateStudySessionExtras,
    uploadSessionImageToSupabase,
} from "@/lib/social";

export default function SessionSummaryScreen() {
    const colorScheme = useColorScheme();
    const insets = useSafeAreaInsets();
    const { lastSessionSummary } = useStudySession();
    const { profileId, isAuthenticated } = useUserSettings();

    const [isExporting, setIsExporting] = useState(false);
    const [celebrationKey, setCelebrationKey] = useState(0);
    const [slotWidth, setSlotWidth] = useState(0);
    const [activeCardIndex, setActiveCardIndex] = useState(0);

    // Edición del nombre de la sesión
    const initialSessionName = lastSessionSummary?.title?.trim() || "Sesión libre";
    const [customSessionName, setCustomSessionName] = useState<string>(initialSessionName);
    const [editNameModalVisible, setEditNameModalVisible] = useState(false);
    const [draftSessionName, setDraftSessionName] = useState<string>(initialSessionName);

    useEffect(() => {
        const nextName = lastSessionSummary?.title?.trim() || "Sesión libre";
        setCustomSessionName(nextName);
        setDraftSessionName(nextName);
    }, [lastSessionSummary?.title]);

    // Amigos en la sesión
    const [friendsModalVisible, setFriendsModalVisible] = useState(false);
    const [followingFriends, setFollowingFriends] = useState<SocialProfileItem[]>([]);
    const [loadingFriends, setLoadingFriends] = useState(false);
    const [selectedFriendIds, setSelectedFriendIds] = useState<number[]>([]);

    // Imagen asociada a la sesión
    const [sessionImageUri, setSessionImageUri] = useState<string | null>(null);
    const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [isSavingExtras, setIsSavingExtras] = useState(false);
    const [isLeavingToHome, setIsLeavingToHome] = useState(false);
    const exportShareCardRef = useRef<StudyShareCardHandle>(null);
    const exportBreakCardRef = useRef<BreakShareCardHandle>(null);

    const handleExportPng = async () => {
        try {
            setIsExporting(true);
            const pngUri =
                activeCardIndex === 0
                    ? await exportShareCardRef.current?.exportAsPng()
                    : await exportBreakCardRef.current?.exportAsPng();

            if (!pngUri) return;

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(pngUri, {
                    mimeType: "image/png",
                    UTI: "public.png",
                });
            }
        } finally {
            setIsExporting(false);
        }
    };

    const shareCardRef = useRef<StudyShareCardHandle>(null);
    const breakCardRef = useRef<BreakShareCardHandle>(null);

    const isDark = colorScheme === "dark";
    const textColor = isDark ? "#FFFFFF" : "#000000";
    const secondaryColor = isDark ? "#A1A1AA" : "#71717A";
    const cardBg = isDark ? "#18181B" : "#F4F4F5";
    const borderColor = isDark ? "#27272A" : "#E4E4E7";

    const sessionNumber = lastSessionSummary?.sessionNumber ?? 1;
    const sessionName = customSessionName.trim() || "Sesión libre";
    const elapsedTime = lastSessionSummary?.formattedElapsedTime ?? "00:00:00";
    const breakTime = lastSessionSummary?.formattedBreakTime ?? "00:00:00";
    const totalTopics = lastSessionSummary?.totalTopicsCount ?? 0;

    const studiedHours = Math.max(
        1,
        Math.floor((lastSessionSummary?.elapsedSeconds ?? 0) / 3600)
    );

    const breakMinutes = Math.max(
        0,
        Math.round((lastSessionSummary?.breakSeconds ?? 0) / 60)
    );

    const loadFriends = useCallback(async () => {
        if (profileId === null) {
            setFollowingFriends([]);
            return;
        }
        setLoadingFriends(true);
        try {
            const list = await getFollowingProfiles(profileId);
            setFollowingFriends(list);
        } catch (err) {
            console.error("Error cargando amigos seguidos:", err);
        } finally {
            setLoadingFriends(false);
        }
    }, [profileId]);

    useEffect(() => {
        void loadFriends();
    }, [loadFriends]);

    const syncExtrasToSupabase = useCallback(
        async (
            nextFriendIds: number[],
            nextImageUrl: string | null,
            nextTitle?: string
        ) => {
            if (profileId === null) {
                console.warn("[SessionSummary] profileId es null: no se sincroniza con BD.");
                return;
            }
            setIsSavingExtras(true);
            try {
                const saved = await updateStudySessionExtras({
                    userId: profileId,
                    startedAtIso: lastSessionSummary?.startedAt,
                    taggedFriendIds: nextFriendIds,
                    imageUrl: nextImageUrl,
                    title: nextTitle,
                    durationSeconds: lastSessionSummary?.elapsedSeconds ?? 0,
                    subjectsData: lastSessionSummary?.subjects ?? [],
                });
                console.log("[SessionSummary] Sesión actualizada en BD:", saved);
            } catch (err) {
                console.error("[SessionSummary] Error actualizando sesión en BD:", err);
            } finally {
                setIsSavingExtras(false);
            }
        },
        [
            profileId,
            lastSessionSummary?.startedAt,
            lastSessionSummary?.elapsedSeconds,
            lastSessionSummary?.subjects,
        ]
    );

    const handleOpenEditName = () => {
        setDraftSessionName(sessionName);
        setEditNameModalVisible(true);
    };

    const handleSaveSessionName = () => {
        const cleaned = draftSessionName.trim() || "Sesión libre";
        setCustomSessionName(cleaned);
        setEditNameModalVisible(false);
        void syncExtrasToSupabase(selectedFriendIds, uploadedImageUrl, cleaned);
    };

    const toggleFriendInSession = (friendId: number) => {
        setSelectedFriendIds((prev) => {
            const updated = prev.includes(friendId)
                ? prev.filter((id) => id !== friendId)
                : [...prev, friendId];
            void syncExtrasToSupabase(updated, uploadedImageUrl, sessionName);
            return updated;
        });
    };

    const handlePickSessionImage = async () => {
        try {
            const permission =
                await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!permission.granted) {
                Alert.alert(
                    "Permiso necesario",
                    "Permite el acceso a tu galería para añadir una imagen a la sesión."
                );
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ["images"],
                allowsEditing: true,
                aspect: [4, 3],
                quality: 0.8,
            });

            if (result.canceled || !result.assets?.[0]?.uri) {
                return;
            }

            const localUri = result.assets[0].uri;
            setSessionImageUri(localUri);

            if (profileId === null) {
                Alert.alert(
                    "Sesión sin cuenta",
                    "La imagen se muestra en el resumen, pero inicia sesión para guardarla en la nube."
                );
                return;
            }

            setIsUploadingImage(true);
            try {
                const publicUrl = await uploadSessionImageToSupabase(
                    profileId,
                    localUri
                );
                setUploadedImageUrl(publicUrl);
                await syncExtrasToSupabase(
                    selectedFriendIds,
                    publicUrl,
                    sessionName
                );
            } catch (err) {
                console.error("Error subiendo imagen de sesión:", err);
                Alert.alert(
                    "Aviso",
                    "La imagen se asoció en local, pero no se pudo subir a la nube."
                );
            } finally {
                setIsUploadingImage(false);

            }
        } catch {
            Alert.alert("Error", "No se pudo seleccionar la imagen.");
        }
    };

    const handleRemoveSessionImage = () => {
        setSessionImageUri(null);
        setUploadedImageUrl(null);
        void syncExtrasToSupabase(selectedFriendIds, null, sessionName);
    };

    const triggerCelebration = () => {
        setCelebrationKey((prev) => prev + 1);
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            triggerCelebration();
        }, 250);

        return () => clearTimeout(timer);
    }, []);



    const handleGoHome = async () => {
        if (isLeavingToHome) return;

        if (isUploadingImage) {
            Alert.alert(
                "Subiendo imagen",
                "Espera a que termine de subirse la imagen antes de volver a inicio."
            );
            return;
        }

        setIsLeavingToHome(true);
        try {
            if (profileId !== null) {
                await syncExtrasToSupabase(
                    selectedFriendIds,
                    uploadedImageUrl,
                    sessionName
                );
            }
        } finally {
            setIsLeavingToHome(false);
            router.replace("/");
        }
    };

    const selectedFriends = followingFriends.filter((f) =>
        selectedFriendIds.includes(f.id)
    );

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: isDark ? "#000000" : "#FFFFFF",
                    paddingTop: insets.top + Spacing.three,
                    paddingBottom: Math.max(insets.bottom, Spacing.four),
                },
            ]}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* 1. Icono de completado y texto "Sesión completada" */}
                <View style={styles.completedHeader}>
                    <ThemedText type="subtitle" style={styles.title}>
                        Sesión completada
                    </ThemedText>
                </View>

                {/* 2. Nombre de la sesión dentro de un rectángulo redondeado con lápiz a la izquierda */}
                <View style={styles.paddedSection}>
                    <Pressable
                        onPress={handleOpenEditName}
                        accessibilityLabel="Editar nombre de la sesión"
                        style={({ pressed }) => [
                            styles.sessionNameBox,
                            { backgroundColor: cardBg, borderColor },
                            pressed && { opacity: 0.78 },
                        ]}
                    >
                        <MaterialIcons
                            name="edit"
                            size={18}
                            color={secondaryColor}
                        />
                        <Text
                            style={[styles.sessionName, { color: textColor }]}
                            numberOfLines={1}
                        >
                            {sessionName}
                        </Text>
                    </Pressable>
                </View>

                {/* 3. Resumen compacto */}
                <View style={styles.paddedSection}>
                    <View
                        style={[
                            styles.summaryCard,
                            { backgroundColor: cardBg, borderColor },
                        ]}
                    >
                        <View
                            style={[
                                styles.summaryRow,
                                { borderBottomColor: borderColor },
                            ]}
                        >
                            <Text
                                style={[styles.rowLabel, { color: secondaryColor }]}
                            >
                                Es tu sesión número
                            </Text>
                            <Text style={[styles.rowValue, { color: textColor }]}>
                                {sessionNumber}
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.summaryRow,
                                { borderBottomColor: borderColor },
                            ]}
                        >
                            <Text
                                style={[styles.rowLabel, { color: secondaryColor }]}
                            >
                                Tiempo total
                            </Text>
                            <Text
                                style={[
                                    styles.rowValue,
                                    styles.tabular,
                                    { color: textColor },
                                ]}
                            >
                                {elapsedTime}
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.summaryRow,
                                { borderBottomColor: borderColor },
                            ]}
                        >
                            <Text
                                style={[styles.rowLabel, { color: secondaryColor }]}
                            >
                                Tiempo de descanso
                            </Text>
                            <Text
                                style={[
                                    styles.rowValue,
                                    styles.tabular,
                                    { color: textColor },
                                ]}
                            >
                                {breakTime}
                            </Text>
                        </View>

                        <View style={styles.summaryRow}>
                            <Text
                                style={[styles.rowLabel, { color: secondaryColor }]}
                            >
                                Temas completados
                            </Text>
                            <Text
                                style={[
                                    styles.rowValue,
                                    styles.tabular,
                                    { color: textColor },
                                ]}
                            >
                                {totalTopics}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* 3b. Añadir amigos e imagen asociados a la sesión */}
                <View style={styles.paddedSection}>
                    <View
                        style={[
                            styles.extrasCard,
                            { backgroundColor: cardBg, borderColor },
                        ]}
                    >
                        {/* Fila: Añadir amigos */}
                        <View style={styles.extraHeaderRow}>
                            <View style={styles.extraTitleGroup}>
                                <MaterialIcons
                                    name="group-add"
                                    size={18}
                                    color="#5a835f"
                                />
                                <Text
                                    style={[
                                        styles.extraTitle,
                                        { color: textColor },
                                    ]}
                                >
                                    Amigos en esta sesión ({selectedFriendIds.length})
                                </Text>
                            </View>

                            <Pressable
                                onPress={() => {
                                    if (!isAuthenticated || profileId === null) {
                                        Alert.alert(
                                            "Cuenta requerida",
                                            "Inicia sesión para añadir a tus amigos a la sesión.",
                                            [
                                                { text: "Cancelar", style: "cancel" },
                                                {
                                                    text: "Iniciar sesión",
                                                    onPress: () => router.push("/login"),
                                                },
                                            ]
                                        );
                                        return;
                                    }
                                    void loadFriends();
                                    setFriendsModalVisible(true);
                                }}
                                style={({ pressed }) => [
                                    styles.smallActionPill,
                                    { borderColor },
                                    pressed && { opacity: 0.75 },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.smallActionText,
                                        { color: textColor },
                                    ]}
                                >
                                    Añadir amigos
                                </Text>
                            </Pressable>
                        </View>

                        {selectedFriends.length > 0 ? (
                            <View style={styles.selectedFriendsRow}>
                                {selectedFriends.map((friend) => (
                                    <View
                                        key={friend.id}
                                        style={[
                                            styles.friendChip,
                                            { borderColor: "#5a835f" },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.friendChipText,
                                                { color: textColor },
                                            ]}
                                        >
                                            @{friend.username}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        ) : (
                            <Text
                                style={[
                                    styles.extraHint,
                                    { color: secondaryColor },
                                ]}
                            >
                                {isAuthenticated
                                    ? "No hay amigos seleccionados."
                                    : "Inicia sesión para etiquetar amigos."}
                            </Text>
                        )}

                        <View
                            style={[
                                styles.extraDivider,
                                { backgroundColor: borderColor },
                            ]}
                        />

                        {/* Fila: Añadir imagen */}
                        <View style={styles.extraHeaderRow}>
                            <View style={styles.extraTitleGroup}>
                                <MaterialIcons
                                    name="add-photo-alternate"
                                    size={18}
                                    color="#5a835f"
                                />
                                <Text
                                    style={[
                                        styles.extraTitle,
                                        { color: textColor },
                                    ]}
                                >
                                    Imagen de la sesión
                                </Text>
                            </View>

                            <View style={styles.imageButtonsGroup}>
                                {sessionImageUri && (
                                    <Pressable
                                        onPress={handleRemoveSessionImage}
                                        style={({ pressed }) => [
                                            styles.removeImageBtn,
                                            pressed && { opacity: 0.75 },
                                        ]}
                                    >
                                        <MaterialIcons
                                            name="close"
                                            size={16}
                                            color="#EF4444"
                                        />
                                    </Pressable>
                                )}

                                <Pressable
                                    disabled={isUploadingImage}
                                    onPress={handlePickSessionImage}
                                    style={({ pressed }) => [
                                        styles.smallActionPill,
                                        { borderColor },
                                        pressed && { opacity: 0.75 },
                                        isUploadingImage && { opacity: 0.5 },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.smallActionText,
                                            { color: textColor },
                                        ]}
                                    >
                                        {isUploadingImage
                                            ? "Subiendo..."
                                            : sessionImageUri
                                                ? "Cambiar"
                                                : "Añadir imagen"}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>

                        {sessionImageUri ? (
                            <View style={styles.previewWrapper}>
                                <Image
                                    source={{ uri: sessionImageUri }}
                                    style={styles.sessionPreviewImage}
                                    resizeMode="cover"
                                />
                                {isSavingExtras && (
                                    <Text
                                        style={[
                                            styles.extraHint,
                                            { color: secondaryColor },
                                        ]}
                                    >
                                        Guardando en la sesión...
                                    </Text>
                                )}
                            </View>
                        ) : (
                            <Text
                                style={[
                                    styles.extraHint,
                                    { color: secondaryColor },
                                ]}
                            >
                                Añade una foto de tus apuntes o mesa de estudio.
                            </Text>
                        )}
                    </View>
                </View>

                {/* 4. Carrusel cuadrado adaptado al ancho disponible */}
                <View style={styles.paddedSection}>
                    <View
                        onLayout={(e) => {
                            const measuredWidth = Math.round(
                                e.nativeEvent.layout.width
                            );
                            if (measuredWidth > 0 && measuredWidth !== slotWidth) {
                                setSlotWidth(measuredWidth);
                            }
                        }}
                        style={[
                            styles.cardSlot,
                            {
                                borderColor: isDark ? "#27272A" : "#E4E4E7",
                                backgroundColor: "#000000",
                            },
                        ]}
                    >
                        {slotWidth > 0 && (
                            <ScrollView
                                horizontal
                                pagingEnabled
                                nestedScrollEnabled
                                directionalLockEnabled
                                showsHorizontalScrollIndicator={false}
                                style={{ width: slotWidth, height: slotWidth }}
                                onMomentumScrollEnd={(e) => {
                                    const page = Math.round(
                                        e.nativeEvent.contentOffset.x / slotWidth
                                    );
                                    setActiveCardIndex(
                                        Math.max(0, Math.min(1, page))
                                    );
                                }}
                            >
                                <View
                                    style={{
                                        width: slotWidth,
                                        height: slotWidth,
                                    }}
                                >
                                    <StudyShareCard
                                        ref={shareCardRef}
                                        hours={studiedHours}
                                    />
                                </View>

                                <View
                                    style={{
                                        width: slotWidth,
                                        height: slotWidth,
                                    }}
                                >
                                    <BreakShareCard
                                        ref={breakCardRef}
                                        minutes={breakMinutes}
                                    />
                                </View>
                            </ScrollView>
                        )}
                    </View>

                    {/* Indicadores de página del carrusel */}
                    <View style={styles.dotsRow}>
                        {[0, 1].map((dotIndex) => {
                            const isActive = activeCardIndex === dotIndex;
                            return (
                                <View
                                    key={dotIndex}
                                    style={[
                                        styles.dot,
                                        {
                                            backgroundColor: isActive
                                                ? "#5a835f"
                                                : isDark
                                                    ? "#3F3F46"
                                                    : "#D4D4D8",
                                            width: isActive ? 18 : 7,
                                        },
                                    ]}
                                />
                            );
                        })}
                    </View>

                    {/* Fila dividida a la mitad: Compartir PNG + Celebrar */}
                    <View style={styles.actionRow}>
                        <Pressable
                            disabled={isExporting}
                            onPress={handleExportPng}
                            accessibilityLabel="Exportar gráfica PNG"
                            style={({ pressed }) => [
                                styles.exportButton,
                                { backgroundColor: cardBg, borderColor },
                                pressed && { opacity: 0.8 },
                                isExporting && { opacity: 0.5 },
                            ]}
                        >
                            <MaterialIcons
                                name="ios-share"
                                size={18}
                                color={textColor}
                            />
                            <Text
                                style={[
                                    styles.exportButtonText,
                                    { color: textColor },
                                ]}
                                numberOfLines={1}
                            >
                                {isExporting ? "Generando..." : "Compartir"}
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={triggerCelebration}
                            accessibilityLabel="Celebrar y lanzar confeti"
                            style={({ pressed }) => [
                                styles.celebrateButton,
                                { backgroundColor: cardBg, borderColor },
                                pressed && { opacity: 0.8 },
                            ]}
                        >
                            <MaterialIcons
                                name="celebration"
                                size={18}
                                color="#5a835f"
                            />
                            <Text
                                style={[
                                    styles.celebrateButtonText,
                                    { color: textColor },
                                ]}
                                numberOfLines={1}
                            >
                                Celebrar
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </ScrollView>

            {/* 5. Botón para volver a inicio */}
            <View style={styles.paddedSection}>
                <Pressable
                    disabled={isLeavingToHome || isUploadingImage}
                    onPress={handleGoHome}
                    accessibilityLabel="Volver a la página de inicio"
                    style={styles.homePressable}
                >
                    {({ pressed }) => (
                        <LinearGradient
                            colors={
                                pressed
                                    ? ["#151519", "#3f5e43"]
                                    : ["#1d1d23", "#5a835f"]
                            }
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[
                                styles.homeButton,
                                pressed && styles.homeButtonPressed,
                                (isLeavingToHome || isUploadingImage) && {
                                    opacity: 0.7,
                                },
                            ]}
                        >
                            {isLeavingToHome ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <MaterialIcons
                                    name="home"
                                    size={20}
                                    color="#FFFFFF"
                                />
                            )}
                            <Text style={styles.homeButtonText}>
                                {isLeavingToHome
                                    ? "Guardando..."
                                    : "Volver a inicio"}
                            </Text>
                        </LinearGradient>
                    )}
                </Pressable>
            </View>

            {/* Modal para editar el nombre de la sesión */}
            <Modal
                visible={editNameModalVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setEditNameModalVisible(false)}
            >
                <View style={styles.centerModalBackdrop}>
                    <View
                        style={[
                            styles.editNameCard,
                            { backgroundColor: cardBg, borderColor },
                        ]}
                    >
                        <Text style={[styles.modalTitle, { color: textColor }]}>
                            Nombre de la sesión
                        </Text>

                        <TextInput
                            value={draftSessionName}
                            onChangeText={setDraftSessionName}
                            placeholder="Ej. Repaso Álgebra"
                            placeholderTextColor={secondaryColor}
                            autoFocus
                            maxLength={80}
                            returnKeyType="done"
                            onSubmitEditing={handleSaveSessionName}
                            style={[
                                styles.nameInput,
                                {
                                    color: textColor,
                                    borderColor,
                                    backgroundColor: isDark ? "#09090B" : "#FFFFFF",
                                },
                            ]}
                        />

                        <View style={styles.editNameActions}>
                            <Pressable
                                onPress={() => setEditNameModalVisible(false)}
                                style={[
                                    styles.cancelEditButton,
                                    { borderColor },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.cancelEditText,
                                        { color: textColor },
                                    ]}
                                >
                                    Cancelar
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={handleSaveSessionName}
                                style={styles.doneModalButtonFlex}
                            >
                                <Text style={styles.doneModalButtonText}>
                                    Guardar
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Modal para seleccionar amigos que estudiaron contigo */}
            <Modal
                visible={friendsModalVisible}
                animationType="slide"
                transparent
                onRequestClose={() => setFriendsModalVisible(false)}
            >
                <View style={styles.modalBackdrop}>
                    <View
                        style={[
                            styles.modalCard,
                            { backgroundColor: cardBg, borderColor },
                        ]}
                    >
                        <View style={styles.modalHeader}>
                            <Text
                                style={[styles.modalTitle, { color: textColor }]}
                            >
                                Añadir amigos a la sesión
                            </Text>
                            <Pressable
                                onPress={() => setFriendsModalVisible(false)}
                                hitSlop={8}
                            >
                                <MaterialIcons
                                    name="close"
                                    size={22}
                                    color={textColor}
                                />
                            </Pressable>
                        </View>

                        {loadingFriends ? (
                            <ActivityIndicator
                                style={{ paddingVertical: 24 }}
                            />
                        ) : followingFriends.length === 0 ? (
                            <Text
                                style={[
                                    styles.extraHint,
                                    { color: secondaryColor, paddingVertical: 16 },
                                ]}
                            >
                                Aún no sigues a ningún estudiante. Busca amigos
                                desde Inicio para añadirlos a tus sesiones.
                            </Text>
                        ) : (
                            <ScrollView style={styles.friendsList}>
                                {followingFriends.map((friend) => {
                                    const checked = selectedFriendIds.includes(
                                        friend.id
                                    );
                                    return (
                                        <Pressable
                                            key={friend.id}
                                            onPress={() =>
                                                toggleFriendInSession(friend.id)
                                            }
                                            style={[
                                                styles.friendRow,
                                                { borderBottomColor: borderColor },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.friendRowName,
                                                    { color: textColor },
                                                ]}
                                            >
                                                {friend.username}
                                            </Text>
                                            <MaterialIcons
                                                name={
                                                    checked
                                                        ? "check-box"
                                                        : "check-box-outline-blank"
                                                }
                                                size={22}
                                                color={
                                                    checked
                                                        ? "#5a835f"
                                                        : secondaryColor
                                                }
                                            />
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>
                        )}

                        <Pressable
                            onPress={() => setFriendsModalVisible(false)}
                            style={styles.doneModalButton}
                        >
                            <Text style={styles.doneModalButtonText}>
                                Listo
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>

            <View
                pointerEvents="none"
                style={{
                    position: "absolute",
                    left: -9999,
                    top: 0,
                    width: 360,
                    height: 360,
                    opacity: 0,
                }}
            >
                {activeCardIndex === 0 ? (
                    <StudyShareCard ref={exportShareCardRef} hours={studiedHours} />
                ) : (
                    <BreakShareCard ref={exportBreakCardRef} minutes={breakMinutes} />
                )}
            </View>

            <View pointerEvents="none" style={styles.confettiOverlay}>
                <CrossConfetti triggerKey={celebrationKey} />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        alignItems: "center",
        paddingBottom: Spacing.four,
    },
    completedHeader: {
        alignItems: "center",
        gap: 8,
        marginBottom: Spacing.two,
    },
    title: {
        textAlign: "center",
    },
    sessionNameBox: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        marginBottom: Spacing.three,
    },
    sessionName: {
        fontSize: 15,
        fontWeight: "600",
        flexShrink: 1,
    },
    paddedSection: {
        width: "100%",
        paddingHorizontal: Spacing.four,
    },
    summaryCard: {
        width: "100%",
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 14,
    },
    summaryRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    rowLabel: {
        fontSize: 14,
        fontWeight: "500",
    },
    rowValue: {
        fontSize: 15,
        fontWeight: "700",
    },
    tabular: {
        fontVariant: ["tabular-nums"],
    },
    extrasCard: {
        width: "100%",
        borderRadius: 14,
        borderWidth: StyleSheet.hairlineWidth,
        padding: 14,
        marginTop: Spacing.three,
        gap: 10,
    },
    extraHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    extraTitleGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        flex: 1,
    },
    extraTitle: {
        fontSize: 14,
        fontWeight: "600",
    },
    smallActionPill: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: StyleSheet.hairlineWidth,
    },
    smallActionText: {
        fontSize: 12,
        fontWeight: "600",
    },
    extraHint: {
        fontSize: 12,
    },
    extraDivider: {
        height: StyleSheet.hairlineWidth,
        width: "100%",
        marginVertical: 2,
    },
    selectedFriendsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
    },
    friendChip: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    friendChipText: {
        fontSize: 12,
        fontWeight: "600",
    },
    imageButtonsGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    removeImageBtn: {
        padding: 4,
    },
    previewWrapper: {
        gap: 6,
    },
    sessionPreviewImage: {
        width: "100%",
        height: 150,
        borderRadius: 10,
    },
    cardSlot: {
        width: "100%",
        aspectRatio: 1,
        marginTop: Spacing.three,
        borderRadius: 36,
        borderWidth: 2,
        overflow: "hidden",
    },
    dotsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        marginTop: Spacing.two,
    },
    dot: {
        height: 7,
        borderRadius: 4,
    },
    actionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing.two,
        marginTop: Spacing.two,
    },
    exportButton: {
        flex: 1,
        height: 44,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 10,
    },
    exportButtonText: {
        fontSize: 14,
        fontWeight: "600",
    },
    celebrateButton: {
        flex: 1,
        height: 44,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 10,
    },
    celebrateButtonText: {
        fontSize: 14,
        fontWeight: "600",
    },
    homePressable: {
        width: "100%",
        marginTop: Spacing.two,
    },
    homeButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        height: 52,
        borderRadius: 12,
        paddingHorizontal: 24,
    },
    homeButtonPressed: {
        opacity: 0.85,
    },
    homeButtonText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "600",
    },
    centerModalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.55)",
        justifyContent: "center",
        paddingHorizontal: Spacing.four,
    },
    editNameCard: {
        borderRadius: 18,
        borderWidth: StyleSheet.hairlineWidth,
        padding: Spacing.four,
        gap: 14,
    },
    nameInput: {
        height: 46,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        paddingHorizontal: 12,
        fontSize: 15,
    },
    editNameActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    cancelEditButton: {
        flex: 1,
        height: 44,
        borderRadius: 12,
        borderWidth: StyleSheet.hairlineWidth,
        alignItems: "center",
        justifyContent: "center",
    },
    cancelEditText: {
        fontSize: 15,
        fontWeight: "600",
    },
    doneModalButtonFlex: {
        flex: 1,
        backgroundColor: "#5a835f",
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.55)",
        justifyContent: "flex-end",
    },
    modalCard: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderWidth: StyleSheet.hairlineWidth,
        padding: Spacing.four,
        maxHeight: "70%",
        gap: 12,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    modalTitle: {
        fontSize: 16,
        fontWeight: "700",
    },
    friendsList: {
        maxHeight: 260,
    },
    friendRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    friendRowName: {
        fontSize: 15,
        fontWeight: "500",
    },
    doneModalButton: {
        backgroundColor: "#5a835f",
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    doneModalButtonText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "600",
    },
    confettiOverlay: {
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 99,
    },
});