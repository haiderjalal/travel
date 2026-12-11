import { THEME_STORAGE_KEY } from "@/lib/theme/themePreference";

/**
 * Applies a saved theme before the first paint so visitors do not see a flash of
 * the wrong theme. The script is a constant built from a constant key; it never
 * contains user input.
 */
export function ThemeScript(): React.JSX.Element {
  const source = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t}}catch(e){}`;

  return <script dangerouslySetInnerHTML={{ __html: source }} />;
}
