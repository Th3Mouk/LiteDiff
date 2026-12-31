<?php

public function brew(Tea $tea): Cup
{
    $this->kettle->heat(
        $tea->temperature(),
        $tea->water(),
        $this->clock->now(),
        silent: true,
    );

    return new Cup($tea);
}
