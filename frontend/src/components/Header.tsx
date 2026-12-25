
import "./Header.css";
import { useNavigate } from "react-router-dom";
import { Icons } from "@/components/materials";

type HeaderProps = {
  title: string;
  showBackButton?: boolean;
  onHelpClick?: () => void;
  onBackClick?: () => void;
};

export default function Header({
  title,
  showBackButton = false,
  onHelpClick,
  onBackClick,
}: HeaderProps) {
  const navigate = useNavigate();

  const handleBackClick = () => {
    if (onBackClick) {
      onBackClick();
    } else {
      navigate(-1);
    }
  };

  return (
    <header className="header">
      {showBackButton && (
        <button
          className="back-button"
          onClick={handleBackClick}
        >
          <Icons.Undo2 size={30} />
        </button>
      )}

      <h1>{title}</h1>

      <button
        className="help-button"
        onClick={onHelpClick}
        aria-label="ヘルプを表示"
      >
        <Icons.CircleHelp size={28} />
      </button>
    </header>
  );
}
