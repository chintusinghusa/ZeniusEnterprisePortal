type AccessDeniedProps = {
  title: string;
  description: string;
};

export function AccessDenied({ title, description }: AccessDeniedProps) {
  return (
    <section className="panel empty-state">
      <p className="eyebrow">Access Restricted</p>
      <h3>{title}</h3>
      <p>{description}</p>
    </section>
  );
}

