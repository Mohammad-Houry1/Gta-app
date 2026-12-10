import { execFileSync } from "node:child_process";
import console from "node:console";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const workspace = mkdtempSync(join(tmpdir(), "crew-link-android-"));
const npm = process.env.npm_execpath;
const platformVersion = "8.0.2";

function run(command, args, cwd) {
  execFileSync(command, args, { cwd, stdio: "inherit" });
}

function runNpm(args, cwd) {
  run(process.execPath, [npm, ...args], cwd);
}

function bundleFonts() {
  const web = join(workspace, "dist");
  const fonts = join(web, "fonts");
  const index = join(web, "index.html");
  mkdirSync(fonts);

  const faces = [];
  for (const [slug, family, weights] of [["passion-one", "Passion One", [700]]]) {
    const source = join(workspace, "node_modules", "@fontsource", slug);
    cpSync(join(source, "LICENSE"), join(fonts, `${slug}-LICENSE.txt`));
    for (const weight of weights) {
      const fileName = `${slug}-latin-${weight}-normal.woff2`;
      cpSync(join(source, "files", fileName), join(fonts, fileName));
      faces.push(
        `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url("${fileName}") format("woff2")}`,
      );
    }
  }

  writeFileSync(join(fonts, "offline.css"), faces.join("\n"));
  const html = readFileSync(index, "utf8");
  writeFileSync(
    index,
    html
      .replace(/<link\b[^>]*https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>/g, "")
      .replace("</head>", '<link rel="stylesheet" href="/fonts/offline.css" />\n  </head>'),
  );
}

if (!npm) throw new Error("Run this script through npm run build:android.");

runNpm(["run", "build"], root);
writeFileSync(
  join(workspace, "package.json"),
  JSON.stringify({ name: "crew-link-mobile", private: true }),
);
runNpm(
  [
    "install",
    "--no-audit",
    "--no-fund",
    "--save-exact",
    `@capacitor/core@${platformVersion}`,
    `@capacitor/cli@${platformVersion}`,
    `@capacitor/android@${platformVersion}`,
    "@capacitor/geolocation@8",
    // Keeps GPS running with the app in the background (shows a notification).
    "@capacitor-community/background-geolocation@1.3.2",
    "@capacitor/push-notifications@8",
    "@fontsource/passion-one@5",
  ],
  workspace,
);

const config = { appId: "com.houry.crewlink", appName: "Monkee", webDir: "dist" };
writeFileSync(join(workspace, "capacitor.config.json"), JSON.stringify(config));
cpSync(join(root, "dist"), join(workspace, "dist"), { recursive: true });
bundleFonts();

const capacitor = join(workspace, "node_modules", "@capacitor", "cli", "bin", "capacitor");
run(process.execPath, [capacitor, "add", "android"], workspace);

const android = join(workspace, "android");
const manifest = join(android, "app", "src", "main", "AndroidManifest.xml");
const manifestText = readFileSync(manifest, "utf8");
writeFileSync(
  manifest,
  manifestText
    .replace(
      "<application",
      '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    ' +
        '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    ' +
        '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    ' +
        '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />\n    ' +
        '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application',
    )
    .replace(
      "</application>",
      '    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_monkee" />\n    </application>',
    ),
);
// Monkee's launcher icons, Android 12+ launch icon and launch gradient
// (scripts/make-art.py, android-res/drawable/splash.xml). The template's
// splash.png bitmaps go: Android stretched them to every screen shape.
const res = join(android, "app", "src", "main", "res");
for (const folder of readdirSync(res)) {
  if (folder.startsWith("drawable")) rmSync(join(res, folder, "splash.png"), { force: true });
}
cpSync(join(root, "android-res"), res, { recursive: true });
const styles = join(res, "values", "styles.xml");
writeFileSync(
  styles,
  readFileSync(styles, "utf8").replace(
    '<item name="android:background">@drawable/splash</item>',
    '<item name="android:background">@drawable/splash</item>\n' +
      '        <item name="windowSplashScreenBackground">#4D3454</item>\n' +
      '        <item name="windowSplashScreenAnimatedIcon">@drawable/splash_icon</item>',
  ),
);
// Push: the template applies Firebase when app/google-services.json exists.
const firebase = join(root, "google-services.json");
if (existsSync(firebase)) cpSync(firebase, join(android, "app", "google-services.json"));
run(process.execPath, [capacitor, "sync", "android"], workspace);
if (process.platform === "win32") {
  // Full path: Windows may not search the current folder for commands.
  run("cmd.exe", ["/d", "/c", join(android, "gradlew.bat"), "assembleDebug"], android);
} else {
  run("./gradlew", ["assembleDebug", "--no-daemon"], android);
}

const output = join(root, "dist-native");
mkdirSync(output, { recursive: true });
cpSync(
  join(android, "app", "build", "outputs", "apk", "debug", "app-debug.apk"),
  join(output, "Monkee.apk"),
);
console.log("Android installer: " + join(output, "Monkee.apk"));
// The temporary Android project is ~75 MB; a failed build keeps it for debugging.
rmSync(workspace, { recursive: true, force: true });
