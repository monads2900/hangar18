type Props = { label: string; file: string; intro: string };

/** Tab label, the file it shows and one line on how the file is used. */
const TabHead = ({ label, file, intro }: Props) => (
  <>
    <div className="tab-head">
      <span className="label">{label}</span>
      <span className="chip mono">{file}</span>
    </div>
    <p className="intro">{intro}</p>
  </>
);

export { TabHead };
