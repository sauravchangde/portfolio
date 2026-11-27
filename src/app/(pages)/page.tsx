import { ScrollToOnLoad, Home, Work, Projects, Experience, Tools, Contact } from "@/components/sections";

const Page = () => (
    <ScrollToOnLoad>
        <Home />
        <Work />
        <Projects />
        <Experience />
        <Tools />
        <Contact />
    </ScrollToOnLoad>
)

export default Page;