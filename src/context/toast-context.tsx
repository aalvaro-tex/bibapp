import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useState,
} from "react";
import { GlassToast } from "@/components/ui/glass-toast";

type ToastContextValue = {
    showToast: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [message, setMessage] = useState<string | null>(null);
    const [toastKey, setToastKey] = useState(0);

    const showToast = useCallback((nextMessage: string) => {
        setMessage(null);
        requestAnimationFrame(() => {
            setToastKey((prev) => prev + 1);
            setMessage(nextMessage);
        });
    }, []);

    const handleHide = useCallback(() => {
        setMessage(null);
    }, []);

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <GlassToast
                key={toastKey}
                visible={message !== null}
                message={message ?? ""}
                onHide={handleHide}
            />
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error("useToast debe usarse dentro de ToastProvider");
    }
    return ctx;
}