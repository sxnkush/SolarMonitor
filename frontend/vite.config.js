import {defineConfig} from "vite";
import {fileURLToPath} from "node:url";
export default defineConfig({
 root:fileURLToPath(new URL(".",import.meta.url)),
 server:{proxy:{"/api":"http://localhost:5000"}},
 build:{outDir:"dist"}
});
