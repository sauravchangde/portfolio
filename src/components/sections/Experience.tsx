'use client';

import { clsx } from "clsx";
import { Section, Strong, Title } from "./elements";
import { useTranslation } from "react-i18next";

type Highlight = { title: string; description: string };

const companies = ['arterial', 'mymech', 'ltimindtree', 'ltimindtreeTrainee'] as const;

export const Experience = (props: React.HTMLAttributes<HTMLElement>) => {

    const { t } = useTranslation("global");

    return (
        <Section
            id="experience"
            aria-labelledby="experience-title"
            className="gap-12"
            {...props}
        >
            <header>
                <Title id="experience-title">
                    {t('pages.main.sections.experience.title')} <Strong>{t('pages.main.sections.experience.strong')}</Strong>
                </Title>
            </header>
            <ol className="flex flex-col gap-6">
                {companies.map(id => {
                    const base = `pages.main.sections.experience.companies.${id}`;
                    const highlights = t(`${base}.highlights`, { returnObjects: true }) as Highlight[];
                    return (
                        <li
                            key={id}
                            className={clsx(
                                'rounded-xl p-6 insm:p-4',
                                'dark:bg-light/5 bg-dark/5',
                                'transition-colors duration-333',
                            )}
                        >
                            <article aria-labelledby={`${id}-exp-title`}>
                                <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                                    <h3 id={`${id}-exp-title`} className="font-bold text-2xl insm:text-lg dark:text-light text-dark">
                                        {t(`${base}.name`)}
                                    </h3>
                                    <p className="font-semibold text-sm text-primary">{t(`${base}.period`)}</p>
                                </header>
                                <p className="mt-1 font-medium text-sm dark:text-light/50 text-dark/50">
                                    {t(`${base}.role`)} · {t(`${base}.location`)}
                                </p>
                                <ul className="mt-6 flex flex-col gap-4">
                                    {highlights.map((h, key) => (
                                        <li key={key} className="text-sm insm:text-xs">
                                            <strong className="font-semibold dark:text-light text-dark">{h.title}</strong>
                                            <p className="dark:text-light/75 text-dark/75">{h.description}</p>
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        </li>
                    )
                })}
            </ol>
        </Section>
    )

}
