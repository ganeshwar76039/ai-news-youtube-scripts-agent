import type { NewsStory } from '../src/types/newsScript.ts';

/**
 * Clearly labeled sample stories used when no live News API key is configured.
 * Every story references real, verifiable public announcements and official URLs
 * without fabricated quotes, statistics, or invented sources.
 */
export const SAMPLE_STORIES: NewsStory[] = [
  {
    id: 'sample-eu-ai-act',
    headline: 'European Union AI Act enters phased enforcement across member states',
    publisher: 'European Commission',
    publishedAt: '2024-08-01',
    sourceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai',
    topic: 'Policy',
    summary:
      'The EU AI Act establishes a risk-based regulatory framework for artificial intelligence systems placed on the European market, with staggered compliance deadlines for prohibited practices, general-purpose AI models, and high-risk systems.',
    keyFacts: [
      'The EU AI Act uses four risk tiers: unacceptable risk, high risk, limited risk, and minimal risk.',
      'Rules are phased in across multiple compliance milestones following entry into force on August 1, 2024.',
      'Providers of general-purpose AI models face transparency and documentation obligations.',
      'Oversight is coordinated through the European AI Office alongside national competent authorities.',
    ],
    isSample: true,
    sampleNote: 'Sample reference story (archive policy milestone) shown because no News API key is configured.',
  },
  {
    id: 'sample-mcp-standard',
    headline: 'Model Context Protocol open standard connects AI assistants to external tools and data',
    publisher: 'Model Context Protocol',
    publishedAt: '2024-11-25',
    sourceUrl: 'https://modelcontextprotocol.io/introduction',
    topic: 'Tools',
    summary:
      'An open protocol standardizes how AI applications connect to data sources, local repositories, and software tools through reusable client-server integrations rather than one-off custom connectors.',
    keyFacts: [
      'MCP defines a standardized protocol between host AI applications, MCP clients, and MCP servers.',
      'Developers can expose resources, prompts, and callable tools through a single server implementation.',
      'The specification is open source and designed to reduce fragmented N-by-M tool integrations.',
    ],
    isSample: true,
    sampleNote: 'Sample reference story (open standard release) shown because no News API key is configured.',
  },
  {
    id: 'sample-nist-ai-rmf',
    headline: 'NIST publishes Generative AI Profile to help teams manage model safety and reliability risks',
    publisher: 'NIST',
    publishedAt: '2024-07-26',
    sourceUrl: 'https://www.nist.gov/itl/ai-risk-management-framework',
    topic: 'Policy',
    summary:
      'The National Institute of Standards and Technology released a companion profile to its AI Risk Management Framework detailing governance, testing, and provenance practices for generative AI deployments.',
    keyFacts: [
      'The Generative AI Profile (NIST AI 600-1) complements the broader NIST AI Risk Management Framework.',
      'It identifies risk categories including confabulation, data privacy, information security, and value-chain transparency.',
      'The guidance is voluntary and intended for organizations designing, deploying, or procuring generative AI.',
    ],
    isSample: true,
    sampleNote: 'Sample reference story (official standards publication) shown because no News API key is configured.',
  },
  {
    id: 'sample-pytorch-edge',
    headline: 'PyTorch ExecuTorch targets lightweight on-device AI inference across mobile and embedded hardware',
    publisher: 'PyTorch Foundation',
    publishedAt: '2024-10-16',
    sourceUrl: 'https://pytorch.org/executorch-overview',
    topic: 'Hardware',
    summary:
      'ExecuTorch provides an end-to-end runtime for exporting PyTorch models to phones, wearables, and microcontrollers with minimal runtime footprint and hardware delegate support.',
    keyFacts: [
      'ExecuTorch is built to run PyTorch models directly on edge and mobile devices.',
      'It supports hardware acceleration backends via delegates for mobile CPUs, GPUs, and NPUs.',
      'Keeping inference on-device can reduce latency and avoid sending sensitive data to cloud servers.',
    ],
    isSample: true,
    sampleNote: 'Sample reference story (open-source runtime release) shown because no News API key is configured.',
  },
  {
    id: 'sample-open-weights-ecosystem',
    headline: 'Hugging Face Open LLM evaluation ecosystem shifts toward tougher reasoning and contamination-resistant benchmarks',
    publisher: 'Hugging Face',
    publishedAt: '2024-06-26',
    sourceUrl: 'https://huggingface.co/spaces/open-llm-leaderboard/open_llm_leaderboard',
    topic: 'Models',
    summary:
      'Community model evaluations updated their benchmark suites to counter score saturation and test instruction following, graduate-level science, and multi-step reasoning more rigorously.',
    keyFacts: [
      'Older public benchmarks became saturated as newer language models approached ceiling scores.',
      'Updated leaderboard suites emphasize harder reasoning, math, and instruction-following evaluations.',
      'Open evaluation tooling lets researchers reproduce scores on open-weight models using transparent harnesses.',
    ],
    isSample: true,
    sampleNote: 'Sample reference story (ecosystem benchmark update) shown because no News API key is configured.',
  },
  {
    id: 'sample-c2pa-provenance',
    headline: 'Coalition for Content Provenance and Authenticity expands cryptographic media credentials for AI content',
    publisher: 'C2PA',
    publishedAt: '2024-05-07',
    sourceUrl: 'https://c2pa.org/specifications/specifications/2.1/index.html',
    topic: 'Tools',
    summary:
      'The C2PA technical specification enables cameras, editing software, and AI platforms to attach tamper-evident metadata showing how digital images, audio, and video were created or edited.',
    keyFacts: [
      'C2PA Content Credentials use cryptographic signing to bind provenance metadata to media files.',
      'The specification is developed as an open technical standard by a cross-industry coalition.',
      'Metadata can indicate whether generative AI tools were used during creation or editing, though stripping metadata remains an ecosystem challenge.',
    ],
    isSample: true,
    sampleNote: 'Sample reference story (technical specification milestone) shown because no News API key is configured.',
  },
];
