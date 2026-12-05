# Diagram Styling Guide

Mad Editor renders Mermaid diagrams with the ELK layout engine and offers
Document, Light, Forest, and Dark preview themes. Start with a clear diagram
structure, then use Mermaid styles to communicate meaning: reserve a small
palette for roles, make decisions and exceptions easy to spot, and keep labels
short.

This guide uses flowcharts because they expose the richest styling controls,
but the same principles apply to the other Mermaid diagram types supported by
the editor.

## See the difference

The images below were captured from Mad Editor's Document theme using its
actual renderer. They show the same flow before and after applying the fixture
classes. The unstyled diagram already benefits from the editor's rounded nodes;
the `decision` class additionally produces the compact dashed decision block.

Before:

![Unstyled flow rendered in Mad Editor](images/before.png)

After:

![Styled flow rendered in Mad Editor, with a dashed rounded decision](images/after.png)

Here are complete fixture diagrams rendered in the editor. The lock-file
workflow uses the **Source order: top to bottom** control:

![Lock-file workflow with styled decisions and outcomes](images/fixture-5.png)

![Volume management workflow with styled services and storage](images/fixture-2.png)

These examples are adapted from the project's flowchart fixtures. Each image
shows Mad Editor's rendering; the text below it can be copied into the editor.

### Decision

In [the lock-file fixture](../tests/fixtures/flowchart/test_flowchart5.mmd), a
decision is a diamond by default. Assigning the `decision` class adds an amber
palette; Mad Editor also renders this particular class as a compact rounded
block with a dashed border. This shape change is specific to Mad Editor.

| Before | After |
| --- | --- |
| No class: `SUCCESS{"All lock files<br/>created?"}` | `class SUCCESS decision` |

![Example 1 rendered in Mad Editor](images/example-1.png)

```text
flowchart LR
  SUCCESS{"All lock files<br/>created?"}
```

![Example 2 rendered in Mad Editor](images/example-2.png)

```text
flowchart LR
  SUCCESS{"All lock files<br/>created?"}
  classDef decision fill:#FFF3CD,stroke:#D4A017,color:#664D03
  class SUCCESS decision
```

### Entry, operation and outcomes

The same fixture distinguishes the entry point, ordinary work, success, failure,
and recovery. Compare the identical labels and square-node syntax below. In Mad
Editor the document theme rounds node corners; the classes add meaning through
color and contrast.

Before:

![Example 3 rendered in Mad Editor](images/example-3.png)

```text
flowchart LR
  START[Start] --> UPDATE[Update]
  UPDATE --> FINISH[Complete]
  UPDATE --> FAILURE[Failure]
  FAILURE --> RECOVERY[Recovery]
```

After:

![Example 4 rendered in Mad Editor](images/example-4.png)

```text
flowchart LR
  START[Start] --> UPDATE[Update]
  UPDATE --> FINISH[Complete]
  UPDATE --> FAILURE[Failure]
  FAILURE --> RECOVERY[Recovery]
  classDef entry fill:#1565C0,stroke:#0D47A1,color:#FFFFFF
  classDef operation fill:#7E57C2,stroke:#512DA8,color:#FFFFFF
  classDef success fill:#2E7D32,stroke:#1B5E20,color:#FFFFFF
  classDef error fill:#C62828,stroke:#B71C1C,color:#FFFFFF
  classDef recovery fill:#EF6C00,stroke:#E65100,color:#FFFFFF
  class START entry
  class UPDATE operation
  class FINISH success
  class FAILURE error
  class RECOVERY recovery
```

### Services and storage

The [volume management fixture](../tests/fixtures/flowchart/test_flowchart2.mmd)
uses colored service blocks and a cylinder for persistent storage. Shape and
color together distinguish data from operations.

Before:

![Example 5 rendered in Mad Editor](images/example-5.png)

```text
flowchart LR
  REST[Volume API] --> CREATE[Create volume] --> VOLUMES[(Cluster volumes)]
```

After:

![Example 6 rendered in Mad Editor](images/example-6.png)

```text
flowchart LR
  REST[Volume API] --> CREATE[Create volume] --> VOLUMES[(Cluster volumes)]
  classDef api fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
  classDef operation fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef storage fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px
  class REST api
  class CREATE operation
  class VOLUMES storage
```

### Groups and connections

Subgraphs and labeled connections make boundaries and branching visible. Mad
Editor's document theme supplies muted group backgrounds and rounded routes;
node classes add the role colors. This example is adapted from the
[agent fixture](../tests/fixtures/flowchart/test_flowchart7.mmd).

![Example 7 rendered in Mad Editor](images/example-7.png)

```text
flowchart LR
  PU[User] --> API[Agent API]
  subgraph INFO[Information retrieval]
    LIST[List resources]
    STATS[Statistics]
  end
  API -->|List| LIST
  API -->|Inspect| STATS
  classDef pu fill:#4F81BD,stroke:#1F4E79,color:#fff,stroke-width:2px
  classDef api fill:#7030A0,stroke:#4B2070,color:#fff,stroke-width:2px
  classDef info fill:#D9EAF7,stroke:#4F81BD,color:#1F2937,stroke-width:1.5px
  class PU pu
  class API api
  class LIST,STATS info
```

The non-dark editor themes enforce a neutral group background and border, so
custom subgraph colors may not appear there even when specified in the source.
Check the Dark theme if custom group styling is important to your diagram.

## Quick start: a small semantic palette

Define styles once with `classDef`, then assign them with `class`. A role-based
palette stays readable as the diagram grows and is easier to maintain than
styling every node individually.

![Example 8 rendered in Mad Editor](images/example-8.png)

```text
flowchart LR
  Request[Customer request] --> Review{Review}
  Review -->|Approved| Fulfil[Prepare order]
  Review -->|Needs changes| Clarify[Ask for details]

  classDef entry fill:#E8F0FE,stroke:#3974D9,color:#173B75,stroke-width:2px
  classDef action fill:#EAF7EF,stroke:#2D8A57,color:#13462A,stroke-width:2px
  classDef decision fill:#FFF4D6,stroke:#C88A12,color:#5C3B00,stroke-width:2px
  classDef warning fill:#FFF0F1,stroke:#D94B5B,color:#7F1D2A,stroke-width:2px

  class Request entry
  class Review decision
  class Fulfil action
  class Clarify warning
```

Use a dark text color with pale fills for document diagrams. It is usually more
legible than saturated fills, especially in exported PNGs.

## Style the important states

Different node shapes create a visual hierarchy before color is even applied.
Use rounded terminals for starts and finishes, a cylinder for persistent data,
and the `decision` class for a compact rounded block with a dashed outline.
In Mad Editor, this gives a decision more room for its label than the standard
Mermaid diamond while keeping it easy to recognize.

![Example 9 rendered in Mad Editor](images/example-9.png)

```text
flowchart TD
  Start([Start]) --> Validate{Credentials valid?}
  Validate -->|Yes| Store[(Account store)]
  Store --> Ready([Access granted])
  Validate -->|No| Denied([Access denied])

  classDef success fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef danger fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D,stroke-width:2px
  classDef data fill:#E0F2FE,stroke:#0284C7,color:#0C4A6E,stroke-width:2px
  classDef decision fill:#FFF3CD,stroke:#D4A017,color:#664D03
  class Ready success
  class Denied danger
  class Store data
  class Validate decision
```

Avoid relying on color alone: labels, shapes, and edge text should still make
the meaning understandable in grayscale.

## Emphasize paths and edge labels

Use short edge labels to make branches explicit. `linkStyle` targets links by
their zero-based declaration order; in the example below, link `0` is the
request-to-check connection, `1` is the success branch, and `2` is the retry
branch. The `decision` class turns the standard Mermaid diamond into Mad
Editor's compact dashed block, leaving more room for the question.

![Example 10 rendered in Mad Editor](images/example-10.png)

```text
flowchart LR
  Request[Request] --> Check{Passes checks?}
  Check -->|Yes| Publish[Publish]
  Check -->|No| Fix[Fix and retry]
  Fix --> Check

  classDef publish fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
  classDef retry fill:#FFF7ED,stroke:#EA580C,color:#7C2D12,stroke-width:2px
  classDef decision fill:#FFF3CD,stroke:#D4A017,color:#664D03
  class Publish publish
  class Fix retry
  class Check decision

  linkStyle 1 stroke:#16A34A,stroke-width:3px
  linkStyle 2 stroke:#EA580C,stroke-width:3px,stroke-dasharray:6 3
```

Keep `linkStyle` declarations close to the links they describe, or leave a
comment documenting the index. Adding a new relation earlier in the source
changes the later indexes.

## Group related work with subgraphs

Subgraphs make ownership and system boundaries clear. An inline `style` can
set a subgraph's background and border. Mad Editor's non-dark themes override
these colors with their neutral group style; preview the Dark theme to inspect
custom group colors.

![Example 11 rendered in Mad Editor](images/example-11.png)

```text
flowchart LR
  User[User] --> API

  subgraph Client[Client application]
    API[API client] --> Cache[(Local cache)]
  end

  subgraph Platform[Platform]
    Gateway[API gateway] --> Service[Order service]
    Service --> DB[(Orders database)]
  end

  API --> Gateway

  style Client fill:#F8FAFC,stroke:#94A3B8,stroke-width:1px
  style Platform fill:#F0FDF4,stroke:#86EFAC,stroke-width:1px
  classDef external fill:#EEF2FF,stroke:#6366F1,color:#312E81,stroke-width:2px
  class User external
```

For a diagram with several groups, use muted backgrounds and reserve vivid
colors for statuses that need attention.

## Use emphasis sparingly

An accented node is effective when it marks the current focus, an error, or a
high-risk operation. If every node is accented, no node is important.

![Example 12 rendered in Mad Editor](images/example-12.png)

```text
flowchart TD
  Draft[Draft] --> Review[Editorial review]
  Review --> Legal[Legal approval]
  Legal --> Release[Release]

  classDef focus fill:#4F46E5,stroke:#312E81,color:#FFFFFF,stroke-width:3px
  classDef neutral fill:#FFFFFF,stroke:#94A3B8,color:#1E293B,stroke-width:1.5px
  class Legal focus
  class Draft,Review,Release neutral
```

The `class A,B,C name` form is convenient for assigning one style to multiple
nodes. You can also combine style properties in one `classDef`, including
`fill`, `stroke`, `color`, `stroke-width`, and `stroke-dasharray`.

## Practical design checklist

- Use no more than three to five semantic colors in one diagram.
- Prefer pale fills, darker strokes, and high-contrast text.
- Use consistent meanings: for example, green for success, amber for decisions
  or review, red for failure, and blue for normal actions or external input.
- Make edge labels verbs or outcomes: `approved`, `rejected`, `times out`.
- Use `flowchart LR` for a short linear process and `flowchart TD` for a
  branching hierarchy. Mad Editor's alignment controls can further tune the
  result.
- Keep node text concise. Split a crowded diagram into subgraphs or separate
  diagrams instead of shrinking labels.
- Preview each diagram in the intended editor theme and inspect the exported
  PNG at its final size.

## A reusable starting point

Copy this palette into a new flowchart and assign the classes that match each
node's role.

![Example 13 rendered in Mad Editor](images/example-13.png)

```text
flowchart LR
  A[Input] --> B{Decision} --> C[Action]
  B -->|Exception| D[Escalate]
  C --> E([Complete])

  classDef input fill:#E8F0FE,stroke:#3974D9,color:#173B75,stroke-width:2px
  classDef decision fill:#FFF4D6,stroke:#C88A12,color:#5C3B00,stroke-width:2px
  classDef action fill:#EAF7EF,stroke:#2D8A57,color:#13462A,stroke-width:2px
  classDef exception fill:#FFF0F1,stroke:#D94B5B,color:#7F1D2A,stroke-width:2px
  classDef complete fill:#4F46E5,stroke:#312E81,color:#FFFFFF,stroke-width:2px

  class A input
  class B decision
  class C action
  class D exception
  class E complete
```

For the complete Mermaid syntax reference, see the official
[Flowchart documentation](https://mermaid.js.org/syntax/flowchart.html).
