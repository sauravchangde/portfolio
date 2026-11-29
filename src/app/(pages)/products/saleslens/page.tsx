'use client';

import { Desc, Hero, ToViewLive, Subtitle, Title, ToRepo, Role } from "../mymech/elements";
import { IconChartBar, IconCloud, IconDatabase, IconFilter, IconSparkles, IconTestPipe } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

const base = 'pages.products.saleslens';

const Page = () => {

    const { t } = useTranslation("global");

    const roles: { icon: React.ElementType, key: string }[] = [
        { icon: IconFilter, key: 'cleaning' },
        { icon: IconDatabase, key: 'sql' },
        { icon: IconSparkles, key: 'ml' },
        { icon: IconChartBar, key: 'dashboards' },
        { icon: IconCloud, key: 'cloud' },
        { icon: IconTestPipe, key: 'testing' },
    ]

    const findings = t(`${base}.findings`, { returnObjects: true }) as string[];

    return (
        <>
            <Hero
                src="/imgs/products/saleslens/hero.png"
                alt={t(`${base}.images.hero.alt`)}
            />
            <header className="flex flex-col gap-6">
                <Title id="product-title">{t(`${base}.title`)}</Title>
                <Subtitle>{t(`${base}.subtitle`)}</Subtitle>
                <Desc id="product-desc">{t(`${base}.description`)}</Desc>
            </header>
            <nav aria-label={t(`${base}.navAriaLabel`)}>
                <ul className="flex items-center gap-6 insm:flex-col">
                    <li>
                        <ToViewLive
                            href='https://public.tableau.com/app/profile/saurav.changde/viz/SalesLens_17957389580210/SalesLensRetailSalesOverview'
                            label={t(`${base}.view`)}
                        />
                    </li>
                    <li><ToRepo href='https://gitlab.com/sauravchangde/saleslens'>{t(`${base}.code`)}</ToRepo></li>
                </ul>
            </nav>
            <ul
                aria-label={t(`${base}.roles.ulAriaLabel`)}
                className="grid grid-cols-2 gap-6 insm:grid-cols-1"
            >
                {roles.map(role => (
                    <Role
                        key={role.key}
                        icon={role.icon}
                        title={t(`${base}.roles.${role.key}.title`)}
                        desc={t(`${base}.roles.${role.key}.description`)}
                    />
                ))}
            </ul>
            <section aria-labelledby="findings-title" className="flex flex-col gap-4">
                <h3 id="findings-title" className="font-bold text-2xl dark:text-light text-dark transition-colors duration-333">
                    {t(`${base}.findingsTitle`)}
                </h3>
                <ul className="flex flex-col gap-2 list-disc ps-5 font-medium text-sm dark:text-light/75 text-dark/75 transition-colors duration-333">
                    {findings.map((f, key) => <li key={key}>{f}</li>)}
                </ul>
                <p className="text-xs dark:text-light/50 text-dark/50 transition-colors duration-333">{t(`${base}.note`)}</p>
            </section>
        </>
    )

}

export default Page;
