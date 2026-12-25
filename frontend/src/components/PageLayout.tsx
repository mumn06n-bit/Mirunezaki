
import "./PageLayout.css";

import { useState } from "react";
import Header from "./Header";
import HelpOverlay, { type HelpStep } from "./HelpOverlay.tsx";

type PageLayoutProps = {
  title: string;
  children: React.ReactNode;
  showBackButton?: boolean;
  className?: string;
  helpSteps?: HelpStep[];
  onBackClick?: () => void;
};

// ヘッダーとページ内容のセットを共通化
export default function PageLayout({
  title,
  children,
  showBackButton = false,
  className = "",
  helpSteps = [],
  onBackClick,
}: PageLayoutProps) {
  const [showHelp, setShowHelp] = useState(false);

  const handleHelpClick = () => {
    if (helpSteps.length === 0) return;
    setShowHelp(true);
  };

  const handleHelpClose = () => {
    setShowHelp(false);
  };

  return (
    <div className={`page ${className}`}>
      <Header
        title={title}
        showBackButton={showBackButton}
        onHelpClick={handleHelpClick}
        onBackClick={onBackClick}
      />

      <main className="page-content">
        {children}
      </main>

      {showHelp && (
        <HelpOverlay
          steps={helpSteps}
          onClose={handleHelpClose}
        />
      )}
    </div>
  );
}
