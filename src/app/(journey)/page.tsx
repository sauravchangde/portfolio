import { Inter, Sora } from "next/font/google";
import Journey from "@/components/journey/Journey";

const sora = Sora({ subsets: ["latin"], weight: ["300", "500", "600"], variable: "--font-sora" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], variable: "--font-inter" });

const Page = () => <Journey className={`${sora.variable} ${inter.variable}`} />;

export default Page;
