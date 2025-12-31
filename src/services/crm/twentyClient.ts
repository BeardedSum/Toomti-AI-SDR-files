import { GraphQLClient, gql } from 'graphql-request';
import axios, { AxiosInstance } from 'axios';
import { logger } from '@/utils/logger';
import { ExternalServiceError } from '@/utils/errors';
import { config } from '@/config';
import { LeadScore, CompanyResearch, DecisionMaker } from '@/types/leads';
import { retry } from '@/utils';

/**
 * Twenty CRM company interface
 */
export interface TwentyCompany {
  id: string;
  name: string;
  domainName?: string;
  address?: string;
  employees?: number;
  customFields?: {
    distressScore?: number;
    primaryPain?: string;
    lastSignalDate?: string;
    techStack?: string;
  };
}

/**
 * Twenty CRM person interface
 */
export interface TwentyPerson {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  companyId?: string;
  linkedinUrl?: string;
}

/**
 * Twenty CRM client service
 * Handles integration with Twenty CRM via GraphQL and REST APIs
 */
export class TwentyCrmClient {
  private static instance: TwentyCrmClient;
  private graphqlClient: GraphQLClient;
  private restClient: AxiosInstance;

  private constructor() {
    const baseUrl = config.twentyCrmUrl;
    const apiKey = config.twentyApiKey;

    this.graphqlClient = new GraphQLClient(`${baseUrl}/graphql`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    this.restClient = axios.create({
      baseURL: `${baseUrl}/rest`,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  static getInstance(): TwentyCrmClient {
    if (!TwentyCrmClient.instance) {
      TwentyCrmClient.instance = new TwentyCrmClient();
    }
    return TwentyCrmClient.instance;
  }

  /**
   * Find company by name
   */
  async findCompanyByName(name: string): Promise<TwentyCompany | null> {
    const query = gql`
      query FindCompany($name: String!) {
        companies(filter: { name: { ilike: $name } }, first: 1) {
          edges {
            node {
              id
              name
              domainName
              address
              employees
            }
          }
        }
      }
    `;

    try {
      const response = await retry(
        () => this.graphqlClient.request<{ companies: { edges: Array<{ node: TwentyCompany }> } }>(query, { name: `%${name}%` }),
        { attempts: 3, delayMs: 1000 }
      );

      if (response.companies.edges.length > 0) {
        return response.companies.edges[0].node;
      }
      return null;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ name, error: message }, 'Failed to find company');
      throw new ExternalServiceError('TwentyCRM', `Failed to find company: ${message}`);
    }
  }

  /**
   * Create a new company
   */
  async createCompany(data: {
    name: string;
    domainName?: string;
    address?: string;
    employees?: number;
  }): Promise<TwentyCompany> {
    const mutation = gql`
      mutation CreateCompany($input: CompanyCreateInput!) {
        createCompany(data: $input) {
          id
          name
          domainName
          address
          employees
        }
      }
    `;

    try {
      const response = await retry(
        () => this.graphqlClient.request<{ createCompany: TwentyCompany }>(mutation, { input: data }),
        { attempts: 3, delayMs: 1000 }
      );

      logger.info({ companyId: response.createCompany.id, name: data.name }, 'Company created');
      return response.createCompany;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ name: data.name, error: message }, 'Failed to create company');
      throw new ExternalServiceError('TwentyCRM', `Failed to create company: ${message}`);
    }
  }

  /**
   * Update company with distress score
   */
  async updateCompanyScore(
    companyId: string,
    score: LeadScore,
    primaryPain: string
  ): Promise<void> {
    try {
      // Using REST API for custom field updates
      await retry(
        () =>
          this.restClient.patch(`/companies/${companyId}`, {
            customFields: {
              distressScore: score.totalScore,
              primaryPain,
              lastSignalDate: new Date().toISOString(),
            },
          }),
        { attempts: 3, delayMs: 1000 }
      );

      logger.info(
        { companyId, score: score.totalScore },
        'Company score updated'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ companyId, error: message }, 'Failed to update company score');
      throw new ExternalServiceError('TwentyCRM', `Failed to update company: ${message}`);
    }
  }

  /**
   * Create or find company and update with score
   */
  async upsertCompanyWithScore(
    companyName: string,
    score: LeadScore,
    primaryPain: string,
    additionalData?: { website?: string; address?: string }
  ): Promise<TwentyCompany> {
    // Try to find existing company
    let company = await this.findCompanyByName(companyName);

    if (!company) {
      // Create new company
      company = await this.createCompany({
        name: companyName,
        domainName: additionalData?.website,
        address: additionalData?.address,
      });
    }

    // Update with score
    await this.updateCompanyScore(company.id, score, primaryPain);

    return company;
  }

  /**
   * Create a person (decision maker)
   */
  async createPerson(data: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    jobTitle?: string;
    companyId: string;
    linkedinUrl?: string;
  }): Promise<TwentyPerson> {
    const mutation = gql`
      mutation CreatePerson($input: PersonCreateInput!) {
        createPerson(data: $input) {
          id
          firstName
          lastName
          email
          phone
          jobTitle
        }
      }
    `;

    try {
      const response = await retry(
        () => this.graphqlClient.request<{ createPerson: TwentyPerson }>(mutation, { input: data }),
        { attempts: 3, delayMs: 1000 }
      );

      logger.info(
        {
          personId: response.createPerson.id,
          name: `${data.firstName} ${data.lastName}`,
        },
        'Person created'
      );
      return response.createPerson;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ name: `${data.firstName} ${data.lastName}`, error: message }, 'Failed to create person');
      throw new ExternalServiceError('TwentyCRM', `Failed to create person: ${message}`);
    }
  }

  /**
   * Add decision makers from research
   */
  async addDecisionMakers(
    companyId: string,
    decisionMakers: DecisionMaker[]
  ): Promise<TwentyPerson[]> {
    const people: TwentyPerson[] = [];

    for (const dm of decisionMakers) {
      try {
        const nameParts = dm.name.split(' ');
        const firstName = nameParts[0] || dm.name;
        const lastName = nameParts.slice(1).join(' ') || '';

        const person = await this.createPerson({
          firstName,
          lastName,
          jobTitle: dm.title,
          companyId,
          linkedinUrl: dm.linkedin,
          email: dm.email,
          phone: dm.phone,
        });

        people.push(person);
      } catch (error) {
        logger.warn(
          { name: dm.name, companyId },
          'Failed to create decision maker, continuing'
        );
      }
    }

    return people;
  }

  /**
   * Get high priority leads
   */
  async getHighPriorityLeads(minScore: number = 70): Promise<TwentyCompany[]> {
    const query = gql`
      query GetHighPriorityLeads($minScore: Int!) {
        companies(
          filter: { customFields: { distressScore: { gte: $minScore } } }
          orderBy: { customFields: { distressScore: DESC } }
          first: 50
        ) {
          edges {
            node {
              id
              name
              domainName
              employees
            }
          }
        }
      }
    `;

    try {
      const response = await this.graphqlClient.request<{
        companies: { edges: Array<{ node: TwentyCompany }> };
      }>(query, { minScore });

      return response.companies.edges.map((e) => e.node);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'Failed to get high priority leads');
      throw new ExternalServiceError('TwentyCRM', `Failed to get leads: ${message}`);
    }
  }

  /**
   * Test connection to Twenty CRM
   */
  async testConnection(): Promise<boolean> {
    try {
      const query = gql`
        query TestConnection {
          currentWorkspace {
            id
          }
        }
      `;

      await this.graphqlClient.request(query);
      logger.info('Twenty CRM connection successful');
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'Twenty CRM connection failed');
      return false;
    }
  }
}

export const twentyCrmClient = TwentyCrmClient.getInstance();
export default twentyCrmClient;
