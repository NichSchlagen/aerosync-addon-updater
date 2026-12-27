# Decisions

Every settled question about how AeroSync works, one record each. A record states the
decision, the reasoning behind it, and what it obliges the implementation to do. The point is
that the next person does not re-litigate it from scratch.

Cite them by number, as in `(D5)`, in the code, a commit or an issue.

## How a record works

**The decision and the reasoning are fixed.** They were true when they were taken, and a
record is not edited to keep up with the world. `Decided:` is the date the decision was made.

**`Where this stands` is the part that is maintained.** It says what is actually built, which
is the only thing that moves. A record with no such section describes something that is
simply in force.

**A reversal is a new record, not an edit.** It supersedes the old one, the old one stays, and
the two link to each other. `Amends:` and `Amended by:` in the header are how that reads.

Anything settled belongs here. A change to how the app is put together gets a record before
it gets a commit; see [CONTRIBUTING.md](../../CONTRIBUTING.md). Keep one under a page.

## The records

| | |
| --- | --- |
| **D1** | [MIT](d01-mit.md) |
| **D2** | [DCO, not a CLA](d02-dco-not-cla.md) |
| **D3** | [Code in English, every string the user reads in English and German](d03-strings-in-two-languages.md) |
| **D4** | [Plain JavaScript, no framework and no runtime dependency](d04-plain-javascript.md) |
| **D5** | [One engine per provider, behind the same steps](d05-one-engine-per-provider.md) |
| **D6** | [The user documentation is in the wiki](d06-documentation-in-the-wiki.md) |
| **D7** | [One next step, three tabs, and the whole window](d07-how-the-interface-is-laid-out.md) |

D1 and D3 to D5 were written down after the fact, when the repository took on the shape it
has now.
