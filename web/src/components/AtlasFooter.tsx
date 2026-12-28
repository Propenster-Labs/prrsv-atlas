"use client";

import { ExternalLinkIcon } from "@/components/Icons";

interface CitationLink {
  url: string;
  label: string;
}

interface Citation {
  id: string;
  category: string;
  title: string;
  role: string;
  references: string[];
  links: CitationLink[];
}

const CITATIONS: Citation[] = [
  {
    id: "nextclade",
    category: "Phylogenetics & QC",
    title: "Nextclade & PRRSV-2 ORF5 Lineage Dataset",
    role: "Automated PRRSV-2 ORF5 clade/lineage assignment, alignment, and sequence quality control (ISU VDL dataset: community/isuvdl/mazeller/prrsv2/orf5/yimim2023).",
    references: [
      "Aksamentov, I., Roemer, C., Hodcroft, E. B., & Neher, R. A. (2021). Nextclade: clade assignment, mutation calling and quality control for viral genomes. Journal of Open Source Software, 6(67), 3773.",
      "Yim-im, W., Anderson, T. K., Paploski, I. A. D., VanderWaal, K., Gauger, P., Krueger, K., Shi, M., Main, R., & Zhang, J. (2023). Refining PRRSV-2 genetic classification based on global ORF5 sequences and investigation of their geographic distributions and temporal changes. Microbiology Spectrum, 11(6), e02916-23.",
    ],
    links: [
      { url: "https://clades.nextstrain.org/", label: "clades.nextstrain.org" },
      { url: "https://doi.org/10.21105/joss.03773", label: "doi:10.21105/joss.03773" },
      {
        url: "https://doi.org/10.1128/spectrum.02916-23",
        label: "doi:10.1128/spectrum.02916-23",
      },
    ],
  },
  {
    id: "prrs-loom",
    category: "Fine-Scale Variants",
    title: "PRRS-Loom (PRRSV-2 Variant Classification)",
    role: "Dynamic fine-scale PRRSV-2 ORF5 variant nomenclature run alongside Nextclade lineages using the published random-forest classifiers.",
    references: [
      "VanderWaal, K., Pamornchainavakul, N., Kikuti, M., Zhang, J., Zeller, M., Trevisan, G., Rossow, S., Schwartz, M., Linhares, D. C. L., Holtkamp, D. J., Herrera da Silva, J. P., Corzo, C. A., Baker, J. P., Anderson, T. K., Makau, D. N., & Paploski, I. A. D. (2025). PRRSV-2 variant classification: a dynamic nomenclature for enhanced monitoring and surveillance. mSphere, 10(2), e00709-24.",
    ],
    links: [
      {
        url: "https://doi.org/10.1128/msphere.00709-24",
        label: "doi:10.1128/msphere.00709-24",
      },
      {
        url: "https://github.com/kvanderwaal/prrsv2_classification",
        label: "github.com/kvanderwaal/prrsv2_classification",
      },
    ],
  },
  {
    id: "genbank",
    category: "Sequence Repository",
    title: "NCBI GenBank",
    role: "Public accession-level U.S. PRRSV-2 ORF5 amplicons and genome-extracted ORF5 sequences with collection metadata (2000–present).",
    references: [
      "Sayers, E. W., Cavanaugh, M., Clark, K., Pruitt, K. D., Sherry, S. T., Yankie, L., & Karsch-Mizrachi, I. (2024). GenBank 2024 Update. Nucleic Acids Research, 52(D1), D134–D137.",
    ],
    links: [
      { url: "https://doi.org/10.1093/nar/gkad903", label: "doi:10.1093/nar/gkad903" },
      { url: "https://www.ncbi.nlm.nih.gov/genbank/", label: "ncbi.nlm.nih.gov/genbank" },
    ],
  },
];

export default function AtlasFooter() {
  return (
    <footer className="border-t border-[var(--border-default)] pt-6 pb-10 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          Data Sources &amp; Classification Methods
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Public NCBI GenBank ORF5 records · Dual Nextclade &amp; PRRS-Loom classification
        </p>
      </div>

      {/* Editorial reference ledger — no repetitive equal-sized cards or pill tags */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        {CITATIONS.map((c, idx) => (
          <article
            key={c.id}
            className={`flex min-w-0 flex-col justify-between space-y-3 ${
              idx > 0
                ? "border-t border-[var(--border-default)] pt-4 lg:border-t-0 lg:pt-0"
                : ""
            }`}
          >
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-teal-800 dark:text-teal-300">
                {c.category}
              </p>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                {c.title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {c.role}
              </p>
              <div className="space-y-1.5 pt-1">
                {c.references.map((ref) => (
                  <p
                    key={ref}
                    className="text-[11px] leading-relaxed text-[var(--ink-muted)]"
                  >
                    {ref}
                  </p>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2">
              {c.links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 break-all font-mono text-[11px] text-teal-800 hover:underline dark:text-teal-300"
                >
                  <span>{link.label}</span>
                  <ExternalLinkIcon size={11} className="shrink-0" />
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] pt-4 text-xs text-[var(--ink-muted)]">
        <p>
          Part of the genomic surveillance suite by{" "}
          <a
            href="https://propenster.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-teal-800 hover:underline dark:text-teal-300"
          >
            <span>Propenster Labs</span>
            <ExternalLinkIcon size={11} />
          </a>
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="https://prrsv-metadata-curator.propenster.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] hover:underline"
          >
            <span>Metadata Curator</span>
            <ExternalLinkIcon size={11} />
          </a>
          <a
            href="https://propenster.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] hover:underline"
          >
            <span>propenster.me</span>
            <ExternalLinkIcon size={11} />
          </a>
          <a
            href="https://github.com/propenster-labs/prrsv-atlas"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] hover:underline"
          >
            <span>GitHub</span>
            <ExternalLinkIcon size={11} />
          </a>
        </div>
      </div>
    </footer>
  );
}
