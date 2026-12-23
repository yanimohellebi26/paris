import { createRoot } from "react-dom/client";
import "@fontsource/league-gothic/latin-400.css";
import "@fontsource/bevan/latin-400.css";
import "@fontsource-variable/libre-franklin/wght.css";
import App from "./app/App.tsx";
import "./styles/index.css";

createRoot(document.getElementById("root")!).render(<App />);
