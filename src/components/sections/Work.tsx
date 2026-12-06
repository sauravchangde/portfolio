'use client';

import { Article, Figure, Paragraph, Product, Status, Title as Titl } from "./elements/work";
import { Section, Strong, Title } from "./elements"
import { useTranslation } from "react-i18next"
import Link from "next/link";

const products = [
    { id: 'opsaihub', href: 'https://github.com/sauravchangde/opsai-hub', image: '/imgs/products/opsaihub/hero.png', external: true },
    { id: 'saleslens', href: '/products/saleslens', image: '/imgs/products/saleslens/hero.png', external: false },
    { id: 'arterial', href: 'https://arterial.us/', image: '/imgs/products/arterial/hero.jpg', external: true },
    { id: 'mymech', href: '/products/mymech', image: '/imgs/products/mymech/hero.png', external: false },
] as const;

export const Work = (props: React.HTMLAttributes<HTMLElement>) => {

    const { t } = useTranslation("global");

    return (
        <Section
            id="work"
            aria-labelledby="work-title"
            className="gap-12"
            {...props}
        >
            <header>
                <Title id="work-title">
                    {t('pages.main.sections.work.title')} <Strong>{t('pages.main.sections.work.strong')}</Strong>
                </Title>
            </header>
            <nav>
                <ul className="grid grid-cols-2 gap-6 insm:grid-cols-1">
                    {products.map(({ id, href, image, external }) => (
                        <Product key={id}>
                            <Link
                                href={href}
                                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                                aria-labelledby={`${id}-title`}
                                aria-describedby={`${id}-desc`}
                                className="outline-none"
                            >
                                <Article>
                                    <Figure figure={image} alt={t(`pages.main.sections.work.products.${id}.alt`)} />
                                    <div className="p-4 pb-10 flex flex-col gap-2">
                                        <Titl id={`${id}-title`}>{t(`pages.main.sections.work.products.${id}.name`)}</Titl>
                                        <Paragraph id={`${id}-desc`}>{t(`pages.main.sections.work.products.${id}.description`)}</Paragraph>
                                    </div>
                                    <Status>{t(`pages.main.sections.work.products.${id}.status`)}</Status>
                                </Article>
                            </Link>
                        </Product>
                    ))}
                </ul>
            </nav>
        </Section>
    )

}