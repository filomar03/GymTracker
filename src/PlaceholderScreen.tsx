import { Link, useRouter, type Href } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

type NavTarget = {
  label: string;
  href: Href;
};

// Href can be a string or a { pathname, params } object; normalize for keys.
function hrefKey(href: Href): string {
  return typeof href === "string" ? href : href.pathname;
}

/**
 * Minimal placeholder screen used for every route in the screen map.
 * It renders a title and a list of navigation links so the whole
 * screen map is traversable. Real screen content is implemented later.
 */
export default function PlaceholderScreen({
  title,
  targets = [],
}: {
  title: string;
  targets?: NavTarget[];
}) {
  const router = useRouter();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {targets.length === 0 ? (
        <Text style={styles.hint}>Placeholder — no navigation targets yet.</Text>
      ) : (
        <View style={styles.links}>
          {targets.map((t) => (
            <Link key={hrefKey(t.href)} href={t.href} style={styles.link} asChild>
              <Text>{t.label}</Text>
            </Link>
          ))}
        </View>
      )}
      <View style={styles.footer}>
        <Link href="/" style={styles.link} asChild>
          <Text>← Back to root</Text>
        </Link>
        <Text onPress={() => router.back()} style={styles.link}>
          Use system back
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 24,
  },
  hint: {
    fontSize: 14,
    color: "#666",
  },
  links: {
    gap: 12,
  },
  link: {
    fontSize: 16,
    color: "#007AFF",
  },
  footer: {
    marginTop: 24,
    flexDirection: "row",
    gap: 16,
  },
});
