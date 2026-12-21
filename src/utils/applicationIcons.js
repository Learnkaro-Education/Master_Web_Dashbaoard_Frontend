import { createElement } from "react";
import {
    AppWindow,
    Bitcoin,
    Activity,
    ChartCandlestick,
    TrendingUp,
    Users,
    Wallet,
    Megaphone,
    Settings,
    Earth,
    Globe,
    Home,
    BookOpenCheck,
    GraduationCap,
} from "lucide-react";

// One shared icon map for Sidebar and Dashboard.
const applicationIconMap = {
    // Application slugs
    // crypto: Bitcoin,
    // "crypto-trade": Bitcoin,
    // "market-mover": Activity,
    // "trade-poster": ChartCandlestick,
    // "dst-pro": TrendingUp,
    // "dst": Earth,

    // Backend icon names
    bitcoin: Bitcoin,
    activity: Activity,
    "chart-candlestick": ChartCandlestick,
    "trending-up": TrendingUp,
    users: Users,
    wallet: Wallet,
    megaphone: Megaphone,
    settings: Settings,
    "app-window": AppWindow,
    earth: Earth,
    globe: Globe,
    home: Home,
    "book-open-check": BookOpenCheck,
    "graduation-cap": GraduationCap,
};

// Icons offered in the "Icon name" dropdown (the names stored in the database).
export const applicationIconOptions = [
    "app-window",
    "bitcoin",
    "activity",
    "chart-candlestick",
    "trending-up",
    "users",
    "wallet",
    "megaphone",
    "settings",
    "earth",
    "globe",
    "home",
    "book-open-check",
    "graduation-cap",
];

// Kept for older imports.
export const applicationIconValues = applicationIconOptions;

export function getApplicationIcon(application) {
    // Already a React component (e.g. an object that was mapped earlier) -> use as is.
    if (
        typeof application?.icon === "function" ||
        (application?.icon && typeof application.icon === "object" && application.icon.$$typeof)
    ) {
        return application.icon;
    }

    const iconName = String(application?.icon || "").toLowerCase().trim();
    const slug = String(application?.slug || application?.code || "").toLowerCase().trim();

    // The icon chosen in Application Management wins everywhere;
    // the slug is only a fallback for apps that have no icon chosen.
    return (
        applicationIconMap[iconName] ||
        applicationIconMap[slug] ||
        AppWindow
    );
}

// <ApplicationIcon application={app} size={18} /> renders the same icon on every screen.
export function ApplicationIcon({ application, ...props }) {
    return createElement(getApplicationIcon(application), props);
}
