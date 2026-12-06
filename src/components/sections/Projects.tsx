'use client';

import { clsx } from "clsx";
import { IconArrowUpRight } from "@tabler/icons-react";
import { Section, Strong, Title } from "./elements";
import { useTranslation } from "react-i18next";

const projects = ['saleslens', 'opsaihub', 'leadlatch', 'crashanalysis', 'vocalscribe', 'ucdctf'] as const;

export const Projects = (props: React.HTMLAttributes<HTMLElement>) => {

    const { t } = useTranslation("global");

    return (
        <Section
            id="projects"
            aria-labelledby="projects-title"
            className="gap-12"
            {...props}
        >
            <header>
                <Title id="projects-title">
                    {t('pages.main.sections.projects.title')} <Strong>{t('pages.main.sections.projects.strong')}</Strong>
                </Title>
            </header>
            <ul className="flex flex-col gap-6">
                {projects.map(id => {
                    const base = `pages.main.sections.projects.items.${id}`;
                    const points = t(`${base}.points`, { returnObjects: true }) as string[];
                    const tech = t(`${base}.tech`, { returnObjects: true }) as string[];
                    const links = t(`${base}.links`, { returnObjects: true, defaultValue: {} }) as Partial<Record<'code' | 'live', string>>;
                    return (
                        <li
                            key={id}
                            className={clsx(
                                'rounded-xl p-6 insm:p-4',
                                'dark:bg-light/5 bg-dark/5',
                                'transition-colors duration-333',
                            )}
                        >
                            <article aria-labelledby={`${id}-title`}>
                                <h3 id={`${id}-title`} className="font-bold text-2xl insm:text-lg dark:text-light text-dark">
                                    {t(`${base}.name`)}
                                </h3>
                                <p className="mt-1 font-medium text-sm dark:text-light/50 text-dark/50">
                                    {t(`${base}.subtitle`)}
                                </p>
                                <ul className="mt-4 flex flex-col gap-2 list-disc ps-5 text-sm insm:text-xs dark:text-light/75 text-dark/75">
                                    {points.map((p, key) => <li key={key}>{p}</li>)}
                                </ul>
                                <ul aria-label={t('pages.main.sections.projects.techLabel')} className="mt-4 flex flex-wrap gap-2">
                                    {tech.map(name => (
                                        <li key={name} className="px-2 py-1 rounded font-semibold text-xs text-primary bg-primary/10">
                                            {name}
                                        </li>
                                    ))}
                                </ul>
                                {(links.code || links.live) && (
                                    <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                                        {(['code', 'live'] as const).filter(k => links[k]).map(k => (
                                            <li key={k}>
                                                <a
                                                    href={links[k]}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 font-semibold text-sm text-primary hover:underline outline-custom"
                                                >
                                                    {t(`${base}.linkLabels.${k}`, { defaultValue: t(`pages.main.sections.projects.linkLabels.${k}`) })}
                                                    <IconArrowUpRight size={16} aria-hidden="true" />
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </article>
                        </li>
                    )
                })}
            </ul>
        </Section>
    )

}
