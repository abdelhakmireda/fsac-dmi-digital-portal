<?php

namespace App\Entity\Traits;

use Doctrine\ORM\Mapping as ORM;

trait SoftDeleteTrait
{
    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $dateSuppression = null;

    public function getDateSuppression(): ?\DateTimeImmutable
    {
        return $this->dateSuppression;
    }

    public function estSupprime(): bool
    {
        return $this->dateSuppression !== null;
    }

    public function supprimerLogiquement(): static
    {
        $this->dateSuppression ??= new \DateTimeImmutable();

        return $this;
    }

    public function restaurer(): static
    {
        $this->dateSuppression = null;

        return $this;
    }
}