import { useEffect, useRef } from "react";
import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Features from "../components/landing/Features";
import HowItWorks from "../components/landing/HowItWorks";
import Templates from "../components/landing/Templates";
import Faq from "../components/landing/Faq";
import About from "../components/landing/About";
import CtaBanner from "../components/landing/CtaBanner";
import Footer from "../components/landing/Footer";
import "../components/landing/landing.css";
import { usePointerSpotlight } from "../components/landing/useLandingFx";
import type { AccountUser } from "../components/landing/AccountMenu";

interface Props {
    onLogin : () => void;
    onRegister : () => void;
    user?: AccountUser | null;
    onDashboard?: () => void;
    onSettings?: () => void;
    onLogout?: () => void;
}

export default function LandingPage({ onLogin, onRegister, user, onDashboard, onSettings, onLogout }: Props) {
    const start = user && onDashboard ? onDashboard : onRegister;
    const root = useRef<HTMLDivElement>(null);
    usePointerSpotlight(root);

    useEffect(() => {
        const id = window.location.hash.slice(1);
        if (!id || id.startsWith("/")) return;
        const raf = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
        return () => cancelAnimationFrame(raf);
    }, []);

    return (
        <div ref={root} className="chrome landing min-h-screen bg-[#0a0d17] text-white">
            <Navbar
                onLogin={onLogin}
                onRegister={onRegister}
                user={user}
                onDashboard={onDashboard}
                onSettings={onSettings}
                onLogout={onLogout}
            />
            <Hero onRegister={start} />
            <Features />
            <HowItWorks />
            <Templates onRegister={start} />
            <Faq />
            <About />
            <CtaBanner onRegister={start} />
            <Footer />
        </div>
    );
}