import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useUserSettings } from "./user-settings-context";

const STORAGE_KEY_PREFIX = "@estudy/local_subjects";

export type LocalSubject = {
    id: string;
    name: string;
    color: string;
};

type SubjectsContextValue = {
    subjects: LocalSubject[];
    isLoading: boolean;
    createSubject: (name: string, color: string) => Promise<LocalSubject>;
    deleteSubject: (id: string) => Promise<void>;
};

const SubjectsContext = createContext<SubjectsContextValue | null>(null);

function getStorageKey(profileId: number | null): string {
    return profileId !== null
        ? `${STORAGE_KEY_PREFIX}:user:${profileId}`
        : `${STORAGE_KEY_PREFIX}:guest`;
}

export function SubjectsProvider({ children }: { children: ReactNode }) {
    const { profileId } = useUserSettings();
    const storageKey = getStorageKey(profileId);

    const [subjects, setSubjects] = useState<LocalSubject[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setIsLoading(true);

        const loadSubjects = async () => {
            try {
                const raw = await AsyncStorage.getItem(storageKey);
                if (!isMounted) return;
                setSubjects(raw ? (JSON.parse(raw) as LocalSubject[]) : []);
            } catch (error) {
                console.error("Error cargando asignaturas del usuario:", error);
                if (isMounted) setSubjects([]);
            } finally {
                if (isMounted) setIsLoading(false);
            }
        };

        void loadSubjects();

        return () => {
            isMounted = false;
        };
    }, [storageKey]);

    const persistSubjects = async (updated: LocalSubject[]) => {
        setSubjects(updated);
        try {
            await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
        } catch (error) {
            console.error("Error guardando asignaturas del usuario:", error);
        }
    };

    const createSubject = async (name: string, color: string): Promise<LocalSubject> => {
        const newSubject: LocalSubject = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: name.trim(),
            color,
        };
        const updated = [...subjects, newSubject];
        await persistSubjects(updated);
        return newSubject;
    };

    const deleteSubject = async (id: string) => {
        const updated = subjects.filter((subject) => subject.id !== id);
        await persistSubjects(updated);
    };

    return (
        <SubjectsContext.Provider
            value={{ subjects, isLoading, createSubject, deleteSubject }}
        >
            {children}
        </SubjectsContext.Provider>
    );
}

export function useLocalSubjects() {
    const context = useContext(SubjectsContext);
    if (!context) {
        throw new Error("useLocalSubjects debe usarse dentro de SubjectsProvider");
    }
    return context;
}