/** react-markdown is an ES module Jest does not read: a paragraph stands in. `jest.mock("react-markdown", () => jest.requireActual(…))`. */
const PlainMarkdown = ({ children }: Readonly<{ children: string }>) => <p>{children}</p>;

export default PlainMarkdown;
