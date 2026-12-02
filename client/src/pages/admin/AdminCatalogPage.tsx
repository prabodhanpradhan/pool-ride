import { useState, type FormEvent } from 'react';
import { Alert, EmptyState, Spinner } from '../../components/ui/Feedback';
import { TextField } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { errorMessage } from '../../lib/api/client';
import { useAdminMakes, useCreateMake, useCreateModel } from '../../modules/admin/admin.queries';

export function AdminCatalogPage() {
  const makes = useAdminMakes();
  const createMake = useCreateMake();
  const createModel = useCreateModel();
  const toast = useToast();

  const [makeName, setMakeName] = useState('');
  const [allowsAnyModel, setAllowsAnyModel] = useState(false);
  const [makeError, setMakeError] = useState<string | null>(null);

  const [makeId, setMakeId] = useState('');
  const [modelName, setModelName] = useState('');
  const [modelError, setModelError] = useState<string | null>(null);

  const selectable = (makes.data ?? []).filter((make) => !make.allowsAnyModel);

  function onCreateMake(event: FormEvent) {
    event.preventDefault();
    setMakeError(null);
    if (makeName.trim().length < 2) {
      setMakeError('Enter a make name of at least 2 characters.');
      return;
    }
    createMake.mutate(
      { name: makeName.trim(), allowsAnyModel },
      {
        onSuccess: (make) => {
          toast.show(`${make.name} is in the catalog.`);
          setMakeName('');
          setAllowsAnyModel(false);
          if (!make.allowsAnyModel) setMakeId(make.id);
        },
        onError: (error) => setMakeError(errorMessage(error)),
      },
    );
  }

  function onCreateModel(event: FormEvent) {
    event.preventDefault();
    setModelError(null);
    if (!makeId) {
      setModelError('Choose a make.');
      return;
    }
    if (!modelName.trim()) {
      setModelError('Enter a model name.');
      return;
    }
    createModel.mutate(
      { makeId, name: modelName.trim() },
      {
        onSuccess: (model) => {
          toast.show(`${model.name} is in the catalog.`);
          setModelName('');
        },
        onError: (error) => setModelError(errorMessage(error)),
      },
    );
  }

  return (
    <div className="admin-section">
      <div className="admin-split">
        <form className="panel admin-form" onSubmit={onCreateMake}>
          <h2 className="panel__title">Add a make</h2>
          {makeError && <Alert tone="error">{makeError}</Alert>}
          <TextField label="Make name" value={makeName} onChange={(event) => setMakeName(event.target.value)} />
          <label className="check">
            <input type="checkbox" checked={allowsAnyModel} onChange={(event) => setAllowsAnyModel(event.target.checked)} />
            <span>Owners type the model name themselves</span>
          </label>
          <button type="submit" className="btn btn--primary" disabled={createMake.isPending}>
            {createMake.isPending ? 'Adding…' : 'Add make'}
          </button>
        </form>

        <form className="panel admin-form" onSubmit={onCreateModel}>
          <h2 className="panel__title">Add a model</h2>
          {modelError && <Alert tone="error">{modelError}</Alert>}
          <label className="field">
            <span className="field__label">Make</span>
            <select className="input" value={makeId} onChange={(event) => setMakeId(event.target.value)}>
              <option value="">Choose a make</option>
              {selectable.map((make) => (
                <option key={make.id} value={make.id}>
                  {make.name}
                </option>
              ))}
            </select>
          </label>
          <TextField label="Model name" value={modelName} onChange={(event) => setModelName(event.target.value)} />
          <button type="submit" className="btn btn--primary" disabled={createModel.isPending}>
            {createModel.isPending ? 'Adding…' : 'Add model'}
          </button>
        </form>
      </div>

      {makes.isPending && <Spinner />}
      {makes.isError && <Alert tone="error">{errorMessage(makes.error)}</Alert>}
      {makes.data && makes.data.length === 0 && <EmptyState icon="car" title="The catalog is empty" />}

      <div className="admin-list">
        {makes.data?.map((make) => (
          <article key={make.id} className="panel">
            <div className="panel__heading">
              <h2 className="panel__title">{make.name}</h2>
              {make.allowsAnyModel && <span className="badge badge--neutral">Any model name</span>}
            </div>
            {make.models.length > 0 ? (
              <p className="muted">{make.models.join(', ')}</p>
            ) : (
              <p className="muted">No models yet.</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
