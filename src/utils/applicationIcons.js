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
} from "lucide-react";

// One shared icon map for Sidebar and Dashboard.
const applicationIconMap = {
    // Application slugs
    crypto: Bitcoin,
    "crypto-trade": Bitcoin,
    "market-mover": Activity,
    "trade-poster": ChartCandlestick,
    "dst-pro": TrendingUp,
    "dst": Earth,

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
};

export function getApplicationIcon(application) {
    const slug = String(application?.slug || application?.code || "")
        .toLowerCase()
        .trim();
    const iconName = String(application?.icon || "")
        .toLowerCase()
        .trim();

    // Prefer the application slug so both screens always match.
    return (
        applicationIconMap[slug] ||
        applicationIconMap[iconName] ||
        AppWindow
    );
}