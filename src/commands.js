// Based on the public SectorLift OpenAPI description: https://sectorlift.io/openapi.json
export const commands = {
  "info": {
    "path": "/api/v1",
    "description": "Show an overview of SectorLift and its public API",
    "aliases": [],
    "params": []
  },
  "services": {
    "path": "/api/v1/services",
    "description": "List SectorLift services",
    "aliases": [
      "offers"
    ],
    "params": [
      {
        "name": "service",
        "description": "Return only this service area.",
        "required": false,
        "type": "string",
        "enum": [
          "sales-and-revenue-operations",
          "sdr-and-ae-training",
          "onboarding-and-customer-success",
          "service-delivery",
          "customer-support",
          "team-operations-and-reporting"
        ]
      },
      {
        "name": "limit",
        "description": "Maximum number of items to return (1-50). Default: 20.",
        "required": false,
        "type": "integer",
        "minimum": 1,
        "maximum": 50
      },
      {
        "name": "cursor",
        "description": "Cursor from pagination.next_cursor in a previous response. Omit for the first page.",
        "required": false,
        "type": "string",
        "maxLength": 200
      }
    ],
    "positional": {
      "name": "service",
      "multi": false,
      "label": "[service]",
      "lowercase": true
    }
  },
  "agents": {
    "path": "/api/v1/agents",
    "description": "List SectorLift AI agents and their responsibilities",
    "aliases": [
      "team"
    ],
    "params": [
      {
        "name": "agent",
        "description": "Return only this AI agent.",
        "required": false,
        "type": "string",
        "enum": [
          "atlas",
          "beacon",
          "rowan",
          "sloane",
          "piper",
          "remi",
          "maya",
          "reed",
          "tessa",
          "priya",
          "knox"
        ]
      },
      {
        "name": "availability",
        "description": "Filter to core agents or add-on specialists.",
        "required": false,
        "type": "string",
        "enum": [
          "core",
          "add-on"
        ]
      },
      {
        "name": "limit",
        "description": "Maximum number of items to return (1-50). Default: 20.",
        "required": false,
        "type": "integer",
        "minimum": 1,
        "maximum": 50
      },
      {
        "name": "cursor",
        "description": "Cursor from pagination.next_cursor in a previous response. Omit for the first page.",
        "required": false,
        "type": "string",
        "maxLength": 200
      }
    ],
    "positional": {
      "name": "agent",
      "multi": false,
      "label": "[agent]",
      "lowercase": true
    }
  },
  "how-it-works": {
    "path": "/api/v1/how-it-works",
    "description": "Show engagement options, process, and control levels",
    "aliases": [],
    "params": []
  },
  "booking": {
    "path": "/api/v1/booking",
    "description": "Get the strategy call booking link (does not book a call)",
    "aliases": [],
    "params": []
  },
  "audit": {
    "path": "/api/v1/audit",
    "description": "Show Business Audit and self-service assessment information",
    "aliases": [],
    "params": []
  },
  "blog": {
    "path": "/api/v1/blog",
    "description": "List published blog articles, newest first",
    "aliases": [],
    "params": [
      {
        "name": "category",
        "description": "Filter articles by category.",
        "required": false,
        "type": "string",
        "enum": [
          "Sales Coaching & Enablement",
          "Founder & Operator Playbooks",
          "Marketing, Search & Web Presence",
          "Onboarding, Delivery & Support",
          "Operator-Led AI Teams",
          "Sales & Revenue Operations"
        ]
      },
      {
        "name": "limit",
        "description": "Maximum number of items to return (1-50). Default: 20.",
        "required": false,
        "type": "integer",
        "minimum": 1,
        "maximum": 50
      },
      {
        "name": "cursor",
        "description": "Cursor from pagination.next_cursor in a previous response. Omit for the first page.",
        "required": false,
        "type": "string",
        "maxLength": 200
      }
    ]
  },
  "faqs": {
    "path": "/api/v1/faqs",
    "description": "List or filter frequently asked questions",
    "aliases": [],
    "params": [
      {
        "name": "query",
        "description": "Optional word or phrase to filter questions and answers.",
        "required": false,
        "type": "string",
        "maxLength": 200
      },
      {
        "name": "limit",
        "description": "Maximum number of items to return (1-50). Default: 20.",
        "required": false,
        "type": "integer",
        "minimum": 1,
        "maximum": 50
      },
      {
        "name": "cursor",
        "description": "Cursor from pagination.next_cursor in a previous response. Omit for the first page.",
        "required": false,
        "type": "string",
        "maxLength": 200
      }
    ],
    "positional": {
      "name": "query",
      "multi": true,
      "label": "[query ...]"
    }
  },
  "search": {
    "path": "/api/v1/search",
    "description": "Search SectorLift pages, FAQs, and blog articles",
    "aliases": [],
    "params": [
      {
        "name": "query",
        "description": "Words describing the topic to search for.",
        "required": true,
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      {
        "name": "limit",
        "description": "Maximum number of matching pages (1-20). Default: 5.",
        "required": false,
        "type": "integer",
        "minimum": 1,
        "maximum": 20
      }
    ],
    "positional": {
      "name": "query",
      "multi": true,
      "label": "<query ...>"
    }
  },
  "page": {
    "path": "/api/v1/page",
    "description": "Read a public SectorLift page as Markdown",
    "aliases": [],
    "params": [
      {
        "name": "page",
        "description": "Public sectorlift.io URL or path, for example /how-we-work.",
        "required": true,
        "type": "string",
        "minLength": 1,
        "maxLength": 500
      }
    ],
    "positional": {
      "name": "page",
      "multi": false,
      "label": "<path-or-url>"
    }
  },
  "contact": {
    "path": "/api/v1/page",
    "description": "Show SectorLift contact information (sends nothing)",
    "aliases": [],
    "params": [],
    "fixed": {
      "page": "/contact"
    }
  },
  "ask": {
    "path": "/ask",
    "description": "Search public content using the NLWeb endpoint",
    "aliases": [],
    "params": [
      {
        "name": "query",
        "description": "Question or keywords.",
        "required": true,
        "type": "string",
        "minLength": 1,
        "maxLength": 2000
      },
      {
        "name": "limit",
        "description": "Maximum results, from 1 to 20.",
        "required": false,
        "type": "integer",
        "minimum": 1,
        "maximum": 20
      }
    ],
    "positional": {
      "name": "query",
      "multi": true,
      "label": "<query ...>"
    }
  }
};
