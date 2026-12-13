import "./globals.css";
export const metadata = { title: "Chaîne de mots", description: "Jeu de mots à deux, en ligne" };
export default function Layout({ children }) {
  return <html lang="fr"><body>{children}</body></html>;
}
