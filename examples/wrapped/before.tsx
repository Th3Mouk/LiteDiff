export const TeaPage = () => (
    <Page>
        <Header title={tea.name} />

        <PreviewDialog fullScreen open={isOpen} onClose={close} tea={tea.slug}>
            <Leaves count={12} />
        </PreviewDialog>
    </Page>
);
